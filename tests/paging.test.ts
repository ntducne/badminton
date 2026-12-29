import { describe, expect, test } from 'bun:test';
import { filterEntries, filterPayments, type LedgerFilter } from '../src/lib/ledger-filters';
import {
  entryFilter,
  ownPaymentFilter,
  paymentFilter,
  restrictedPaymentFilter,
  sessionFilter,
} from '../src/lib/list-filters';
import { paginate } from '../src/lib/pagination';
import { visibleEntries, visiblePayments, type Actor } from '../src/lib/policy';
import type { Payment, TreasuryEntry } from '../src/lib/types';

type Doc = Record<string, unknown>;

function matchesValue(value: unknown, condition: unknown): boolean {
  if (condition instanceof RegExp) return typeof value === 'string' && condition.test(value);
  if (!condition || typeof condition !== 'object') return value === condition;
  const operators = condition as Doc;
  return Object.entries(operators).every(([operator, expected]) => {
    switch (operator) {
      case '$in': return (expected as unknown[]).includes(value ?? null);
      case '$nin': return !(expected as unknown[]).includes(value ?? null);
      case '$ne': return value !== expected;
      case '$gte': return typeof value === 'string' && value >= (expected as string);
      case '$lt': return typeof value === 'string' && value < (expected as string);
      case '$regex': return typeof value === 'string'
        && new RegExp(expected as string, operators.$options as string).test(value);
      case '$options': return true;
      default: throw new Error(operator);
    }
  });
}

function matches(document: object, filter: object): boolean {
  return Object.entries(filter).every(([key, condition]) => {
    if (key === '$and') return (condition as object[]).every((item) => matches(document, item));
    if (key === '$or') return (condition as object[]).some((item) => matches(document, item));
    if (key === '$nor') return !(condition as object[]).some((item) => matches(document, item));
    return matchesValue((document as Doc)[key], condition);
  });
}

const select = <T extends object>(documents: T[], filter: object) => documents.filter((item) => matches(item, filter));

const manager: Actor = { id: 'boss', role: 'OWNER' };
const member: Actor = { id: 'me', role: 'USER' };
const actors = [manager, member];

const times = [
  '2026-12-21T16:59:59.999Z',
  '2026-12-21T17:00:00.000Z',
  '2026-12-22T16:59:59.999Z',
  '2026-12-22T17:00:00.000Z',
  '',
];

const optional = ['x', '', null, undefined];
const pick = <T>(values: T[], index: number, step: number) => values[Math.floor(index / step) % values.length];

const payments = Array.from({ length: 3000 }, (_, index) => ({
  id: `${pick(['p', 'pay-qfee-', 'migration:quarter-fee:', 'payment-quarter-'], index, 7)}${index}`,
  quarterId: 'q',
  payerType: pick(['MEMBER', 'GUEST'], index, 1),
  payerId: pick(['me', 'other', '', undefined], index, 2),
  paidById: pick(['me', 'other', '', null, undefined], index, 3),
  sessionId: pick(optional, index, 5),
  quarterSettlementId: pick(optional, index, 11),
  carryOverId: pick(optional, index, 13),
  sourcePaymentId: pick(optional, index, 17),
  collectedByUserId: pick(optional, index, 19),
  type: pick(['QUARTER_FEE', 'SESSION_FEE', undefined], index, 23),
  direction: pick(['RECEIVABLE', 'PAYABLE'], index, 29),
  status: pick(['PENDING', 'PAID', 'CANCELLED'], index, 31),
  createdAt: pick(times, index, 37),
})) as unknown as Payment[];

const ranges: LedgerFilter[] = [
  {},
  { from: '2026-12-22' },
  { to: '2026-12-22' },
  { from: '2026-12-22', to: '2026-12-22' },
];

const onBehalfValues = [undefined, 'PAID_FOR_OTHERS', 'COLLECTED_FOR_FUND'] as const;

describe('paginate', () => {
  test('clamps the page into range', () => {
    expect(paginate(0, 1, 20)).toEqual({ page: 1, pageSize: 20, total: 0, pageCount: 1 });
    expect(paginate(41, 9999, 20)).toEqual({ page: 3, pageSize: 20, total: 41, pageCount: 3 });
    expect(paginate(40, 0, 20)).toEqual({ page: 1, pageSize: 20, total: 40, pageCount: 2 });
  });
});

describe('paymentFilter', () => {
  test('means the same as visiblePayments with filterPayments', () => {
    const filters: LedgerFilter[] = [
      ...['QUARTER_FEE', 'GUEST_FEE', 'SESSION_FEE', 'DEBT_PAYMENT', 'OTHER_INCOME', 'UNKNOWN'].map((type) => ({ type })),
      ...['RECEIVABLE', 'PAYABLE', 'IN'].map((direction) => ({ direction })),
      ...onBehalfValues.map((onBehalf) => ({ onBehalf })),
      { status: 'PAID' },
      { userId: 'other' },
      { type: 'OTHER_INCOME', userId: 'me', onBehalf: 'COLLECTED_FOR_FUND', from: '2026-12-22' },
      ...ranges,
    ];
    for (const actor of actors) {
      for (const filter of filters) {
        expect(select(payments, paymentFilter(filter, actor)))
          .toEqual(filterPayments(visiblePayments(payments, actor), filter));
      }
    }
  });

  test('active leaves out cancelled payments only', () => {
    expect(select(payments, paymentFilter({ active: true }, manager)))
      .toEqual(payments.filter((payment) => payment.status !== 'CANCELLED'));
  });
});

describe('entryFilter', () => {
  const entries = Array.from({ length: 600 }, (_, index) => ({
    id: `e${index}`,
    quarterId: 'q',
    status: 'POSTED',
    paymentId: pick([payments[index].id, payments[index * 3].id, 'missing', '', undefined], index, 1),
    type: pick(['GUEST_PAYMENT', 'ADJUSTMENT'], index, 5),
    direction: pick(['IN', 'OUT'], index, 3),
    createdAt: pick(times, index, 7),
  })) as unknown as TreasuryEntry[];
  const ids = (filter: object | null) => (filter ? select(payments, filter).map((payment) => payment.id) : null);

  test('means the same as visibleEntries with filterEntries', () => {
    const filters: LedgerFilter[] = [
      ...ranges,
      { type: 'ADJUSTMENT' },
      { direction: 'IN' },
      ...onBehalfValues.flatMap((onBehalf) => [{ onBehalf }, { onBehalf, userId: 'me' }, { onBehalf, userId: 'other' }]),
    ];
    for (const actor of actors) {
      const own = new Set(visiblePayments(payments, actor).map((payment) => payment.id));
      for (const filter of filters) {
        const query = entryFilter('q', filter, [
          ids(ownPaymentFilter('q', actor)),
          ids(restrictedPaymentFilter('q', filter)),
        ]);
        expect(select(entries, query)).toEqual(filterEntries(visibleEntries(entries, own, actor), payments, filter));
      }
    }
  });
});

describe('sessionFilter', () => {
  const sessions = [
    { id: 'a', quarterId: 'q1', sessionCode: 'BD-01', sessionDate: '2026-12-22', venueName: 'Sân A', isSettled: true },
    { id: 'b', quarterId: 'q1', sessionCode: 'BD-02', sessionDate: '2026-01-05', venueName: 'San (B).*', isSettled: false },
    { id: 'c', quarterId: 'q2', sessionCode: 'BD-03', sessionDate: '2025-12-22', venueName: 'Sân C' },
  ];
  const found = (filter: Parameters<typeof sessionFilter>[0]) =>
    select(sessions, sessionFilter(filter)).map((session) => session.id);

  test('filters by quarter and status', () => {
    expect(found({})).toEqual(['a', 'b', 'c']);
    expect(found({ status: 'OPEN' })).toEqual(['b', 'c']);
    expect(found({ status: 'SETTLED', quarterId: 'q1' })).toEqual(['a']);
  });

  test('searches code, date and venue without reading regex characters', () => {
    expect(found({ q: 'bd-02' })).toEqual(['b']);
    expect(found({ q: 'sân a' })).toEqual(['a']);
    expect(found({ q: '.*' })).toEqual(['b']);
    expect(found({ q: '(' })).toEqual(['b']);
    expect(found({ q: 'BD.01' })).toEqual([]);
  });

  test('accepts dates written as dd/mm', () => {
    expect(found({ q: '22/12' })).toEqual(['a', 'c']);
    expect(found({ q: '22/12/2026' })).toEqual(['a']);
    expect(found({ q: '5/1' })).toEqual(['b']);
  });
});
