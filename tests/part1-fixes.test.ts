import { describe, test, expect } from 'bun:test';
import { calculateSessionFinances } from '../src/lib/calculations';
import { paymentOutstanding, paymentStatus, paymentStateFilter, reversalBlockCode, treasuryTypeFor } from '../src/lib/finance-service';
import {
  buildQuarterFeePayment, isQuarterFeePayment, memberFeeStatus, planFeeChange,
  restoreSupersededPayment, shouldSupersede, supersedePayment,
} from '../src/lib/quarter-fee';
import { calculateQuarterSettlement } from '../src/lib/quarter-service';
import { isQuarterFrozen } from '../src/lib/session-state';
import { buildPasswordAudit } from '../src/lib/audit';
import type { Payment, Quarter, QuarterMember, Session, SessionParticipant } from '../src/lib/types';

const NOW = '2026-02-01T00:00:00.000Z';

function participant(id: string, patch: Partial<SessionParticipant> = {}): SessionParticipant {
  return {
    id, sessionId: 's', userId: `u-${id}`, userName: id, isGuest: false, attendanceStatus: 'ATTENDING',
    courtFeeShare: 0, shuttleFeeShare: 0, drinkFeeShare: 0, otherFeeShare: 0, guestSurcharge: 0, totalCost: 0,
    totalAdvanced: 0, totalPaid: 0, debtAmount: 0, netSettlement: 0, paymentStatus: 'UNPAID', ...patch,
  };
}

function session(patch: Partial<Session>): Session {
  return { id: 's', courts: [], participants: [], shuttleUsages: [], drinks: [], expenses: [], advances: [], ...patch } as Session;
}

const fee = () => buildQuarterFeePayment({
  id: 'pay-qfee-1', quarterId: 'q', quarterMemberId: 'qm', userId: 'u', userName: 'An',
  fixedCourtFee: 300000, amount: 100000, confirmedBy: 'owner', now: NOW,
});

describe('Part 1', () => {
  test('1: a quarter-fee payment is complete and legacy documents do not give NaN', () => {
    const payment = fee();
    expect(payment).toMatchObject({ payerType: 'MEMBER', refundedAmount: 0, version: 0, type: 'QUARTER_FEE', status: 'PARTIAL' });
    expect(paymentOutstanding(payment)).toBe(200000);
    const legacy = { expectedAmount: 300000, paidAmount: 100000, status: 'PARTIAL', direction: 'RECEIVABLE' } as Payment;
    expect(paymentOutstanding(legacy)).toBe(200000);
    expect(paymentStatus(legacy)).toBe('PARTIAL');
    expect(paymentStateFilter({ ...legacy, id: 'x' })).toEqual({
      id: 'x', paidAmount: 100000, refundedAmount: { $exists: false }, status: 'PARTIAL', version: { $exists: false },
    });
  });

  test('2: quarter-fee money is posted as QUARTER_FEE and moves the member status', () => {
    expect(isQuarterFeePayment(fee())).toBe(true);
    expect(treasuryTypeFor(fee(), 'CONFIRM')).toBe('QUARTER_FEE');
    expect(treasuryTypeFor(fee(), 'REFUND')).toBe('QUARTER_FEE');
    expect(isQuarterFeePayment({ id: 'payment-quarter-qm', direction: 'RECEIVABLE' } as Payment)).toBe(true);
    expect(memberFeeStatus(300000, 300000)).toBe('PAID');
    expect(memberFeeStatus(1, 300000)).toBe('PARTIAL');
    expect(memberFeeStatus(0, 300000)).toBe('UNPAID');
  });

  test('3 and 5: a paid amount change moves the difference and keeps the payment in step', () => {
    const up = planFeeChange([fee()], 150000, 300000);
    expect(up.updated[0].paidAmount).toBe(250000);
    expect(up.createAmount).toBe(0);
    const down = planFeeChange([fee()], -40000, 300000);
    expect(down.updated[0].refundedAmount).toBe(40000);
    expect(paymentOutstanding(down.updated[0])).toBe(240000);
    expect(planFeeChange([], 50000, 300000).createAmount).toBe(50000);
  });

  test('4: settling supersedes an open quarter fee and reopening restores it', () => {
    expect(shouldSupersede(fee())).toBe(true);
    const superseded = supersedePayment(fee(), 'st-1', NOW);
    expect(paymentOutstanding(superseded)).toBe(0);
    const restored = restoreSupersededPayment(superseded, NOW);
    expect(restored.status).toBe('PARTIAL');
    expect(restored.supersededBySettlementId).toBeUndefined();
    expect(paymentOutstanding(restored)).toBe(200000);
  });

  test('6: re-settlement counts money paid on earlier settlements', () => {
    const quarter = { id: 'q', roundingUnit: 1000 } as Quarter;
    const member = { id: 'qm', userId: 'u', userName: 'An', joinedDate: '2026-01-01', paidAmount: 100000 } as QuarterMember;
    const sessions = [session({
      status: 'SETTLED', sessionDate: '2026-01-05',
      participants: [participant('p', { userId: 'u', courtFeeShare: 160000 })],
    })];
    const paid = (direction: 'RECEIVABLE' | 'PAYABLE', amount: number, settlement: string) => ({
      quarterId: 'q', payerId: 'u', quarterSettlementId: settlement, direction, paidAmount: amount, refundedAmount: 0,
    } as Payment);
    const [line] = calculateQuarterSettlement(quarter, [member], sessions, [
      paid('RECEIVABLE', 50000, 'v1'), paid('PAYABLE', 20000, 'v2'),
    ]);
    expect(line.additionalPaid).toBe(30000);
    expect(line.finalBalance).toBe(30000);
  });

  test('7: an absent participant who paid gets the money back', () => {
    const result = calculateSessionFinances(session({
      participants: [participant('a', { attendanceStatus: 'ABSENT_VALID', totalPaid: 40000 })],
    }));
    expect(result.participants[0].netSettlement).toBe(-40000);
    expect(result.participants[0].paymentStatus).toBe('OVERPAID');
  });

  test('8: shares of absent or removed people are redistributed', () => {
    const drink = (ids: string[]) => ({
      id: 'd', totalCost: 30000,
      assignedParticipants: ids.map((participantId) => ({ participantId, participantName: participantId, quantity: 1, amount: 10000 })),
    });
    const participants = [participant('a'), participant('b'), participant('c', { attendanceStatus: 'ABSENT_VALID' })];
    const partial = calculateSessionFinances(session({
      participants,
      drinks: [drink(['a', 'c', 'gone'])] as Session['drinks'],
      expenses: [{ id: 'e', category: 'OTHER', amount: 30000, splitParticipantIds: ['c'] }] as Session['expenses'],
    }));
    expect(partial.participants.map((item) => item.drinkFeeShare)).toEqual([30000, 0, 0]);
    expect(partial.participants.map((item) => item.otherFeeShare)).toEqual([15000, 15000, 0]);
    const none = calculateSessionFinances(session({ participants, drinks: [drink(['c'])] as Session['drinks'] }));
    expect(none.participants.map((item) => item.drinkFeeShare)).toEqual([5000, 5000, 0]);
  });

  test('9: payment entries and reversals cannot be reversed', () => {
    expect(reversalBlockCode({ paymentId: 'p', type: 'MEMBER_PAYMENT' })).toBe('ENTRY_LINKED_TO_PAYMENT');
    expect(reversalBlockCode({ type: 'REVERSAL', reversesEntryId: 'x' })).toBe('ENTRY_IS_REVERSAL');
    expect(reversalBlockCode({ type: 'OTHER_EXPENSE', sourceId: 'e' })).toBe('ENTRY_HAS_SOURCE');
    expect(reversalBlockCode({ type: 'ADJUSTMENT' })).toBeNull();
  });

  test('10: settled and closed quarters are frozen', () => {
    expect(isQuarterFrozen({ status: 'SETTLED' })).toBe(true);
    expect(isQuarterFrozen({ status: 'CLOSED' })).toBe(true);
    expect(isQuarterFrozen({ status: 'ACTIVE' })).toBe(false);
  });

  test('11: the password audit matches AuditLog', () => {
    const log = buildPasswordAudit({ id: 'u', phone: '0900000000' }, NOW);
    expect(log).toMatchObject({ userId: 'system', userName: 'CLI Script', createdAt: NOW });
    expect(typeof log.requestId).toBe('string');
    expect(Object.keys(log)).not.toContain('actorId');
  });
});
