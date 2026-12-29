import { describe, test, expect } from 'bun:test';
import { filterEntries, filterPayments } from '../src/lib/ledger-filters';
import { onBehalfSection } from '../src/lib/on-behalf';
import { findPayerError } from '../src/lib/payers';
import { carryOverPayment, openingBalance, suggestedFee } from '../src/lib/quarter-maths';
import { clashes, datesOnWeekday, moveWeekday, planSessions } from '../src/lib/schedule-dates';
import { newParticipant } from '../src/lib/session-builder';
import { excessCollections, mergeCollections } from '../src/lib/session-inputs';
import { canTransitionSession, hasTakenPlace } from '../src/lib/session-state';
import { isBatchUntouched } from '../src/lib/shuttle-batch-service';
import type { Payment, QuarterCarryOver, SchedulePlan, Session, TreasuryEntry } from '../src/lib/types';

const schedule = { id: 'p', venueId: 'v', dayOfWeek: 2, startTime: '18:00', endTime: '20:00', isActive: true } as SchedulePlan;

describe('session dates', () => {
  test('knows which sessions have taken place in Vietnam time', () => {
    const now = new Date('2026-01-13T12:30:00Z');
    const at = (sessionDate: string, endTime = '20:00', status: Session['status'] = 'OPEN') =>
      hasTakenPlace({ sessionDate, endTime, status, isSettled: status === 'SETTLED' }, now);
    expect(at('2026-01-12')).toBe(true);
    expect(at('2026-01-13', '19:30')).toBe(true);
    expect(at('2026-01-13', '20:00')).toBe(false);
    expect(at('2026-01-14')).toBe(false);
    expect(at('2026-01-14', '20:00', 'SETTLED')).toBe(true);
    expect(at('2026-01-12', '20:00', 'CANCELLED')).toBe(false);
    expect(hasTakenPlace(
      { sessionDate: '2026-01-13', endTime: '20:00', status: 'OPEN', isSettled: false },
      new Date('2026-01-13T17:30:00Z'),
    )).toBe(true);
  });

  test('lists and moves weekdays', () => {
    expect(datesOnWeekday('2026-01-01', '2026-01-31', 2)).toEqual(['2026-01-06', '2026-01-13', '2026-01-20', '2026-01-27']);
    expect(moveWeekday('2026-01-06', 0)).toBe('2026-01-11');
  });

  test('skips days off, past, repeats and clashes', () => {
    const { planned, skipped } = planSessions({
      startDate: '2026-01-01',
      endDate: '2026-01-31',
      daysOff: ['2026-01-27'],
      today: '2026-01-10',
      schedules: [schedule],
      existing: [
        { venueId: 'v', sessionDate: '2026-01-13', startTime: '18:00', endTime: '20:00', status: 'OPEN', schedulePlanId: 'p' },
        { venueId: 'v', sessionDate: '2026-01-20', startTime: '19:00', endTime: '21:00', status: 'OPEN' },
      ],
    });
    expect(planned).toEqual([]);
    expect(skipped.map((item) => item.reason)).toEqual(['PAST', 'ALREADY_GENERATED', 'CLASH', 'DAY_OFF']);
    const slot = { venueId: 'v', sessionDate: '2026-01-20', startTime: '20:00', endTime: '22:00' };
    expect(clashes([{ ...slot, status: 'CANCELLED' }], slot)).toBe(false);
  });
});

describe('quarter money', () => {
  test('opening balance adds earlier quarters only, posted entries only', () => {
    const quarters = [
      { id: 'q1', startDate: '2026-01-01', startingBalance: 100 },
      { id: 'q2', startDate: '2026-04-01', startingBalance: 10 },
      { id: 'q3', startDate: '2026-07-01', startingBalance: 1 },
    ];
    const entry = (quarterId: string, amount: number, direction: 'IN' | 'OUT', status = 'POSTED') =>
      ({ quarterId, amount, direction, status }) as TreasuryEntry;
    const entries = [entry('q1', 50, 'IN'), entry('q1', 20, 'OUT'), entry('q1', 999, 'IN', 'REVERSED'), entry('q2', 7, 'IN')];
    expect(openingBalance(quarters, entries, 'q2')).toBe(140);
    expect(openingBalance(quarters, entries, 'q1')).toBe(100);
  });

  test('suggested fee and carry-over direction', () => {
    expect(suggestedFee(1_000_000, 3, 1000)).toBe(334000);
    expect(suggestedFee(1_000_000, 0, 1000)).toBe(0);
    const row = { id: 'r', userId: 'u', userName: 'U', sourceQuarterId: 'q1', amount: -500 } as QuarterCarryOver;
    expect(carryOverPayment(row, 'q2', 'now')).toMatchObject({ direction: 'PAYABLE', expectedAmount: 500, quarterId: 'q2' });
  });
});

describe('ledger filters', () => {
  const payments = [
    { id: 'a', payerId: 'x', paidById: 'y', sessionId: 's', direction: 'RECEIVABLE', createdAt: '2026-01-05T01:00:00Z' },
    { id: 'b', payerId: 'y', sourcePaymentId: 'a', direction: 'RECEIVABLE', createdAt: '2026-02-05T01:00:00Z' },
  ] as Payment[];
  const entries = [{ paymentId: 'b', direction: 'IN', type: 'SESSION_FEE', createdAt: '2026-02-05T01:00:00Z' }] as TreasuryEntry[];

  test('filters by person, behalf kind and date', () => {
    expect(filterPayments(payments, { userId: 'y' }).map((item) => item.id)).toEqual(['a', 'b']);
    expect(filterPayments(payments, { onBehalf: 'PAID_FOR_OTHERS' }).map((item) => item.id)).toEqual(['a']);
    expect(filterPayments(payments, { onBehalf: 'COLLECTED_FOR_FUND', from: '2026-02-01' }).map((item) => item.id)).toEqual(['b']);
    expect(filterEntries(entries, payments, { onBehalf: 'COLLECTED_FOR_FUND' })).toHaveLength(1);
    expect(filterEntries(entries, payments, { to: '2026-01-31' })).toHaveLength(0);
  });
});

describe('on behalf', () => {
  const participants = ['a', 'b'].map((id) => newParticipant('s', { id, userName: id, userId: `u-${id}` }));

  test('collections are validated and limited to the charge', () => {
    const request = [{ fromParticipantId: 'a', collectedByUserId: 'u-b', amount: 100, method: 'CASH' as const }];
    const merged = mergeCollections(participants, [], request, new Map([['u-b', 'b']]));
    expect(merged.error).toBeNull();
    expect(mergeCollections(participants, [], [{ ...request[0], collectedByUserId: 'u-a' }], new Map([['u-a', 'a']])).error)
      .toBe('INVALID_COLLECTOR');
    const applied = [{ ...merged.collections[0], appliedPaymentId: 'p' }];
    expect(mergeCollections(participants, applied, [], new Map()).collections).toEqual(applied);
    expect(excessCollections([{ id: 'a', userName: 'a', netSettlement: 99 }], merged.collections)).toHaveLength(1);
    expect(excessCollections([{ id: 'a', userName: 'a', netSettlement: 100 }], merged.collections)).toEqual([]);
  });

  test('totals per person, limited to what a user may see', () => {
    const session = {
      isSettled: false,
      expenses: [],
      advances: [{ id: 'd', userId: 'u-b', userName: 'b', amount: 30, category: 'DRINK' }],
      collections: [{ id: 'c', fromParticipantId: 'a', collectedByUserId: 'u-b', collectedByName: 'b', amount: 100, method: 'CASH' }],
    } as unknown as Session;
    const section = onBehalfSection(session, participants, [], { id: 'admin', role: 'ADMIN' });
    expect(section.costs[0]).toMatchObject({ category: 'DRINK', amount: 30, refunded: false });
    expect(section.totals).toEqual([
      { personId: 'u-b', name: 'b', collected: 100, notHandedOver: 100, advanced: 30, advancedNotRefunded: 30, paidForOthers: 0 },
    ]);
    expect(onBehalfSection(session, participants, [], { id: 'other', role: 'USER' }).totals).toEqual([]);
  });

  test('payer rules', () => {
    expect(findPayerError([{ ...participants[0], paidByParticipantId: 'a' }])).toBe('PAYER_IS_SELF');
  });
});

describe('cancel and shuttle stock', () => {
  test('open, locked and reopened sessions can be cancelled', () => {
    expect((['OPEN', 'LOCKED', 'REOPENED'] as const).every((from) => canTransitionSession(from, 'CANCELLED'))).toBe(true);
    expect(canTransitionSession('SETTLED', 'CANCELLED')).toBe(false);
  });

  test('only an untouched batch can be cancelled', () => {
    expect(isBatchUntouched({ totalBalls: 12, remainingBalls: 12 }, [{ type: 'PURCHASE' }])).toBe(true);
    expect(isBatchUntouched({ totalBalls: 12, remainingBalls: 11 }, [{ type: 'PURCHASE' }])).toBe(false);
  });
});
