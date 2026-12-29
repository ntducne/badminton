import { describe, test, expect } from 'bun:test';
import { calculateSessionFinances, computePrices } from '../src/lib/calculations';
import { defaultPrepaid, plannedSessionCount } from '../src/lib/prepaid';
import { applyPayerChanges, removeParticipant } from '../src/lib/payers';
import { calculateQuarterSettlement } from '../src/lib/quarter-service';
import { newParticipant } from '../src/lib/session-builder';
import { buildSessionSummary } from '../src/lib/session-summary';
import { collectionPayment, pendingCollected } from '../src/lib/collection';
import { paymentOutstanding } from '../src/lib/payment-math';
import type { Payment, Quarter, QuarterMember, Session, SessionParticipant } from '../src/lib/types';

const pricing = { memberMale: 59500, memberFemale: 50000, guestMale: 65000, guestFemale: 55000 };

const person = (id: string, patch: Partial<SessionParticipant> = {}) =>
  newParticipant('s', { id, userName: id, userId: `u-${id}`, gender: 'MALE', ...patch });

const session = (participants: SessionParticipant[], patch: Partial<Session> = {}) => ({
  id: 's', quarterId: 'q', status: 'OPEN', isSettled: false, sessionCode: 'B-1', sessionDate: '2026-01-05',
  guestSurcharge: 10000, pricing, prepaidPerMember: 37500, participants, courts: [], shuttleUsages: [], drinks: [], expenses: [], advances: [],
  ...patch,
} as unknown as Session);

const people = () => [
  person('a'),
  person('b', { paidByParticipantId: 'a' }),
  person('c', { gender: 'FEMALE', paidByParticipantId: 'a' }),
  person('g', { userId: undefined, isGuest: true }),
  person('h', { userId: undefined, isGuest: true, gender: 'FEMALE' }),
];

describe('price mode', () => {
  test('the owner note figures', () => {
    const result = calculateSessionFinances(session(people()));
    expect(result.participants.map((item) => item.totalCost)).toEqual([22000, 22000, 12500, 65000, 55000]);
    expect(result.participants.map((item) => item.courtFeeShare)).toEqual([37500, 37500, 37500, 0, 0]);
    expect(result.participants.every((item) => item.guestSurcharge === 0)).toBe(true);
    expect(result.totalCharged).toBe(22000 + 22000 + 12500 + 65000 + 55000 + 3 * 37500);
    const summary = buildSessionSummary(session(result.participants), [], { id: 'x', role: 'ADMIN' });
    expect(summary.groups.find((group) => group.payerParticipantId === 'a')?.total).toBe(56500);
  });

  test('a user only sees their own group', () => {
    const summary = buildSessionSummary(session(people()), [], { id: 'u-b', role: 'USER' });
    expect(summary.groups.map((group) => group.payerParticipantId)).toEqual(['a']);
    expect(summary.counts.unpaidGroups).toBe(3);
  });

  test('missing gender is reported', () => {
    const result = calculateSessionFinances(session([person('a', { gender: undefined })]));
    expect(result.missingGender).toEqual([{ participantId: 'a', userName: 'a' }]);
  });

  test('the prepaid court money is charged once by the quarter, without rounding', () => {
    const settled = session(
      calculateSessionFinances(session([person('a'), person('l', { attendanceStatus: 'ABSENT_LATE' })])).participants,
      { status: 'SETTLED' }
    );
    const members = ['a', 'l'].map((id) => (
      { id, userId: `u-${id}`, userName: id, joinedDate: '2026-01-01', paidAmount: 37500 } as QuarterMember
    ));
    const lines = calculateQuarterSettlement({ id: 'q', roundingUnit: 1000 } as Quarter, members, [settled]);
    expect(lines.map((line) => line.finalBalance)).toEqual([0, 0]);
  });
});

describe('paying and collecting for others', () => {
  test('no self payment, chains or cycles, and removal clears the payer', () => {
    const list = [person('a'), person('b'), person('c')];
    const set = (participantId: string, paidByParticipantId: string) => ({ participantId, paidByParticipantId });
    expect(applyPayerChanges(list, [set('a', 'a')]).error).toBe('PAYER_IS_SELF');
    expect(applyPayerChanges(list, [set('a', 'b'), set('b', 'c')]).error).toBe('PAYER_CHAIN');
    expect(applyPayerChanges(list, [set('a', 'b'), set('b', 'a')]).error).toBe('PAYER_CHAIN');
    expect(applyPayerChanges(list, [set('a', 'zz')]).error).toBe('PARTICIPANT_NOT_FOUND');
    const ok = applyPayerChanges(list, [set('b', 'a')]);
    expect(ok.error).toBeNull();
    expect(removeParticipant(ok.participants, 'a').every((item) => !item.paidByParticipantId)).toBe(true);
  });

  test('a collected payment is owed to the fund exactly once', () => {
    const source = { id: 'p', quarterId: 'q', payerName: 'An', expectedAmount: 22000, paidAmount: 22000 } as Payment;
    const owed = collectionPayment(source, { id: 'u-c', name: 'C' }, 22000, 'collect:1', '2026-01-05T00:00:00Z');
    expect(paymentOutstanding(source)).toBe(0);
    expect(paymentOutstanding(owed)).toBe(22000);
    expect(owed.sourcePaymentId).toBe('p');
    expect(owed.sessionId).toBeUndefined();
    expect(pendingCollected([owed])).toBe(22000);
    expect(pendingCollected([{ ...owed, paidAmount: 22000, status: 'PAID' }])).toBe(0);
  });
});

describe('prices computed from the session money', () => {
  const computed = (participants: SessionParticipant[], patch: Partial<Session> = {}) => calculateSessionFinances(session(participants, {
    pricing: undefined,
    prepaidPerMember: undefined,
    courts: [{ totalCost: 300000 }] as Session['courts'],
    ...patch,
  }));
  const mixed = () => [
    person('a'), person('c', { gender: 'FEMALE' }),
    person('g', { isGuest: true, userId: undefined }), person('h', { isGuest: true, userId: undefined, gender: 'FEMALE' }),
  ];

  test('covers the total, with the two surcharges, rounded up to 500', () => {
    const prices = computePrices(301000, mixed(), 10000, 10000, 10000);
    expect(prices).toEqual({ memberFemale: 65500, memberMale: 75500, guestFemale: 75500, guestMale: 85500 });
    const sum = prices.memberFemale + prices.memberMale + prices.guestFemale + prices.guestMale;
    expect(sum).toBeGreaterThanOrEqual(301000);
    expect(computePrices(5000, mixed(), 10000, 10000, 10000).memberFemale).toBe(0);
  });

  test('assigned costs stay on their people and unassigned ones are shared', () => {
    const result = computed(mixed(), {
      drinks: [
        { id: 'd1', totalCost: 20000 },
        { id: 'd2', totalCost: 15000, assignedParticipants: [{ participantId: 'a', participantName: 'a', quantity: 1, amount: 15000 }] },
      ] as Session['drinks'],
    });
    expect(result.computedPricing?.memberFemale).toBe(71500);
    expect(result.participants[0].drinkFeeShare).toBe(15000);
    expect(result.totalCharged).toBeGreaterThanOrEqual(result.totalExpense);
    expect(result.pricingOverridden).toBe(false);
  });

  test('each member deducts their own prepaid amount unless the session overrides it', () => {
    const list = [person('a', { prepaidDefault: 30000 }), person('b', { prepaidDefault: 20000 })];
    expect(computed(list).participants.map((item) => item.courtFeeShare)).toEqual([30000, 20000]);
    expect(computed(list, { prepaidPerMember: 1000 }).participants.map((item) => item.courtFeeShare)).toEqual([1000, 1000]);
  });

  test('without any gender the old calculation is kept', () => {
    const result = computed([person('a', { gender: undefined })]);
    expect(result.computedPricing).toBeNull();
    expect(result.participants[0].courtFeeShare).toBe(300000);
    expect(result.missingGender).toEqual([]);
  });

  test('the prepaid default comes from the planned sessions', () => {
    const planned = plannedSessionCount(
      { startDate: '2026-01-01', endDate: '2026-01-31', daysOff: ['2026-01-06'] },
      [{ dayOfWeek: 2, isActive: true }]
    );
    expect(planned).toBe(3);
    expect(defaultPrepaid(100000, planned)).toBe(33333);
    expect(defaultPrepaid(100000, 0)).toBeUndefined();
  });

  test('the confirmed differences hold exactly and the surplus stays small', () => {
    const list = [
      person('a'), person('b'),
      person('c', { gender: 'FEMALE' }), person('d', { gender: 'FEMALE' }), person('e', { gender: 'FEMALE' }),
      person('g', { isGuest: true, userId: undefined }), person('h', { isGuest: true, userId: undefined, gender: 'FEMALE' }),
    ];
    const result = computed(list, {
      courts: [{ totalCost: 402000 }] as Session['courts'],
    });
    const prices = result.computedPricing!;
    expect(prices.memberMale - prices.memberFemale).toBe(10000);
    expect(prices.guestFemale - prices.memberFemale).toBe(5000);
    expect(prices.guestMale - prices.memberMale).toBe(10000);
    expect(prices.memberFemale % 500).toBe(0);
    expect(result.totalCharged).toBeGreaterThanOrEqual(402000);
    expect(result.totalCharged - 402000).toBeLessThan(500 * list.length);
  });
});
