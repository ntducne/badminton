import { describe, test, expect } from 'bun:test';
import { calculateSessionFinances, checkIsBeforeDeadline, getNextSession } from '../src/lib/calculations';
import { isTokenRevoked } from '../src/lib/policy';
import { calculateQuarterSettlement } from '../src/lib/quarter-service';
import { quarterSettlementCsv } from '../src/lib/report-export';
import { computeSessionTotals, removePerson } from '../src/lib/session-inputs';
import { newParticipant } from '../src/lib/session-builder';
import { withGender, withMember, withoutMember } from '../src/lib/session-members';
import { buildSessionSummary } from '../src/lib/session-summary';
import { closeCancelledSession } from '../src/lib/settlement-service';
import type { Quarter, QuarterMember, QuarterSettlementLine, Session, SessionParticipant } from '../src/lib/types';

const NOW = '2026-02-01T00:00:00.000Z';
const person = (id: string, patch: Partial<SessionParticipant> = {}) =>
  newParticipant('s', { id, userName: id, userId: `u-${id}`, gender: 'FEMALE', ...patch });
const session = (participants: SessionParticipant[], patch: Partial<Session> = {}) => ({
  id: 's', quarterId: 'q', status: 'OPEN', isSettled: false, sessionCode: 'B-1', sessionDate: '2026-01-05',
  startTime: '18:00', endTime: '20:00', participants, courts: [], shuttleUsages: [], drinks: [], expenses: [], advances: [],
  ...patch,
} as unknown as Session);
const courts = (totalCost: number) => [{ totalCost }] as Session['courts'];

describe('money', () => {
  test('someone whose price is not known yet is not listed as paid', () => {
    const list = [person('a', { gender: undefined }), person('g', { isGuest: true, userId: undefined, gender: 'MALE' })];
    const { groups } = buildSessionSummary(session(list, { courts: courts(200000) }), [], { id: 'x', role: 'ADMIN' });
    expect(groups.find((group) => group.payerParticipantId === 'a')?.status).toBe('UNPAID');
  });
  test('removing a person hands their share of the costs to the others who used them', () => {
    const share = (id: string) => ({ participantId: id, participantName: id, quantity: 1, amount: 15000 });
    const drinks = [{
      id: 'd', sessionId: 's', drinkName: 'x', isShared: true, quantity: 2, unitPrice: 15000, totalCost: 30000,
      assignedParticipants: [share('a'), share('g')],
    }];
    const expenses = [{ id: 'e', category: 'OTHER', amount: 20000, splitParticipantIds: ['b', 'g'] }] as unknown as Session['expenses'];
    const next = removePerson(session([person('a'), person('b'), person('g', { isGuest: true })], { drinks, expenses }), 'g');
    expect(next.drinks[0].assignedParticipants).toEqual([{ ...share('a'), amount: 30000 }]);
    expect(next.expenses[0].splitParticipantIds).toEqual(['b']);
    expect(calculateSessionFinances(next).participants.map((item) => item.drinkFeeShare + item.otherFeeShare)).toEqual([30000, 20000]);
  });

  test('a drink is paid only by the people who had it, whatever amounts were sent', () => {
    const share = (id: string, quantity = 1) => ({ participantId: id, participantName: id, quantity, amount: 1 });
    const { drinks } = computeSessionTotals('s', [], { drinks: [
      { id: 'd1', sessionId: 's', drinkName: 'x', isShared: true, quantity: 2, unitPrice: 15000, totalCost: 0, assignedParticipants: [share('a'), share('b')] },
      { id: 'd2', sessionId: 's', drinkName: 'y', isShared: true, quantity: 3, unitPrice: 10000, totalCost: 0, assignedParticipants: [share('a', 2), share('c')] },
    ] });
    const expenses = [{ id: 'e', category: 'OTHER', amount: 20000, splitParticipantIds: ['b', 'c'] }] as unknown as Session['expenses'];
    const result = calculateSessionFinances(session([person('a'), person('b'), person('c'), person('z')], { drinks, expenses }));
    expect(result.participants.map((item) => [item.drinkFeeShare, item.otherFeeShare]))
      .toEqual([[35000, 0], [15000, 10000], [10000, 10000], [0, 0]]);
    expect(result.difference).toBe(0);
  });

  test('the prices the owner confirmed: 50, 60, 55 and 70', () => {
    const list = [
      person('a'), person('b', { gender: 'MALE' }),
      person('g', { isGuest: true, userId: undefined }), person('h', { isGuest: true, userId: undefined, gender: 'MALE' }),
    ];
    expect(calculateSessionFinances(session(list, { courts: courts(235000) })).pricingInUse)
      .toEqual({ memberFemale: 50000, memberMale: 60000, guestFemale: 55000, guestMale: 70000 });
  });

  test('a member never pays more than the price, and the unused prepaid comes back with the quarter', () => {
    const result = calculateSessionFinances(session([person('a'), person('b')], { courts: courts(60000), prepaidPerMember: 50000 }));
    expect(result.participants.map((item) => [item.totalCost, item.courtFeeShare])).toEqual([[0, 30000], [0, 30000]]);
    expect(result.difference).toBe(0);
    const [line] = calculateQuarterSettlement(
      { id: 'q', roundingUnit: 1000 } as Quarter,
      [{ id: 'm', userId: 'u-a', userName: 'a', joinedDate: '2026-01-01', paidAmount: 50000 } as QuarterMember],
      [session(result.participants, { status: 'SETTLED' })]
    );
    expect(line.finalBalance).toBe(-20000);
  });

  test('the late absence fee lowers the price of the people who played', () => {
    const result = calculateSessionFinances(session(
      [person('a'), person('b'), person('l', { attendanceStatus: 'ABSENT_LATE' })],
      { courts: courts(150000), prepaidPerMember: 30000 }
    ));
    expect(result.computedPricing?.memberFemale).toBe(60000);
    expect(result.difference).toBe(0);
  });

  test('unassigned costs are shared when no gender is known', () => {
    const result = calculateSessionFinances(session([person('a', { gender: undefined }), person('b', { gender: undefined })], {
      drinks: [{ id: 'd', totalCost: 20000 }] as Session['drinks'],
      expenses: [{ id: 'e', category: 'OTHER', amount: 10000, splitParticipantIds: [] }] as unknown as Session['expenses'],
    }));
    expect(result.participants.map((item) => item.totalCost)).toEqual([15000, 15000]);
  });

  test('cancelling a session gives back what was paid and advanced', () => {
    const closed = closeCancelledSession(session([
      person('a', { totalPaid: 50000, totalReimbursed: 10000 }), person('b', { totalAdvanced: 30000 }), person('c', { debtAmount: 9000 }),
    ]), NOW);
    expect(closed.payments.map((item) => [item.participantId, item.direction, item.expectedAmount]))
      .toEqual([['a', 'PAYABLE', 40000], ['b', 'PAYABLE', 30000]]);
    expect(closed.participants.map((item) => item.netSettlement)).toEqual([-40000, -30000, 0]);
    expect(closed.participants[2].debtAmount).toBe(0);
    const summary = buildSessionSummary(
      session(closed.participants, { status: 'CANCELLED', courts: courts(100000) }), [], { id: 'x', role: 'ADMIN' }
    );
    expect(summary.counts.outstandingAmount).toBe(0);
  });
});

describe('sessions follow the member list', () => {
  const member = { userId: 'u-new', userName: 'New', userPhone: '0900000001' } as QuarterMember;
  test('joining, leaving and gender', () => {
    const base = session([person('a')]);
    const joined = withMember(base, member, 'MALE')!;
    expect(joined.participants[1]).toMatchObject({ userId: 'u-new', gender: 'MALE', attendanceStatus: 'ATTENDING' });
    expect(withMember(joined, member)).toBeNull();
    expect(withoutMember(joined, 'u-new')!.participants).toHaveLength(1);
    expect(withoutMember(session([person('a', { totalAdvanced: 1000 })]), 'u-a')).toBeNull();
    expect(withGender(base, 'u-a', 'MALE')!.participants[0].gender).toBe('MALE');
    expect(withGender(base, 'u-a', 'FEMALE')).toBeNull();
  });
  test('missing gender is reported before any gender is known', () => {
    const summary = buildSessionSummary(session([person('a', { gender: undefined })]), [], { id: 'x', role: 'ADMIN' });
    expect(summary.missingGender).toEqual([{ participantId: 'a', userName: 'a' }]);
  });
});

describe('time and security', () => {
  test('session times are Vietnam times on any server', () => {
    const inHours = (hours: number) => new Date(Date.now() + (hours + 7) * 3_600_000).toISOString();
    const at = (hours: number): [string, string] => [inHours(hours).slice(0, 10), inHours(hours).slice(11, 16)];
    expect(checkIsBeforeDeadline(...at(7), 6)).toBe(true);
    expect(checkIsBeforeDeadline(...at(5), 6)).toBe(false);
    const list = [session([], { id: 'x', sessionDate: '2026-01-05', startTime: '18:00' }), session([], { id: 'y', sessionDate: '2026-01-06' })];
    expect(getNextSession(list, new Date('2026-01-05T12:00:00Z'))?.id).toBe('y');
  });
  test('changing the password ends older sign-ins', () => {
    const issued = new Date(NOW).getTime() / 1000;
    expect(isTokenRevoked(issued - 1, NOW)).toBe(true);
    expect(isTokenRevoked(issued, NOW)).toBe(false);
    expect(isTokenRevoked(issued - 1, undefined)).toBe(false);
  });
  test('exported names cannot run as formulas', () => {
    const csv = quarterSettlementCsv([{ userName: '=1+1', finalBalance: -5 } as QuarterSettlementLine]);
    expect(csv).toContain('"\'=1+1"');
    expect(csv).toContain('"-5"');
  });
});
