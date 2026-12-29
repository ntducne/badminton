import type { Document, Filter } from 'mongodb';
import type { LedgerFilter } from './ledger-filters';
import { isManager, type Actor } from './policy';
import type { AuditLog, Payment, Session, TreasuryEntry } from './types';

const LEGACY_QUARTER_FEE_ID = /^(pay-qfee-|migration:quarter-fee:|payment-quarter-)/;
const VIETNAM_UTC_OFFSET_HOURS = 7;

const BLANK = { $in: [null, ''] };
const PRESENT = { $nin: [null, ''] };
const NOTHING = { id: { $in: [] } };

const QUARTER_FEE: Document = {
  quarterSettlementId: BLANK,
  sessionId: BLANK,
  direction: 'RECEIVABLE',
  $or: [{ type: 'QUARTER_FEE' }, { id: LEGACY_QUARTER_FEE_ID }],
};

function all(clauses: Document[]): Document {
  return clauses.length ? { $and: clauses } : {};
}

function vietnamDayStart(day: string, addDays = 0): string {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date + addDays, -VIETNAM_UTC_OFFSET_HOURS)).toISOString().slice(0, 19);
}

function rangeClauses({ from, to }: LedgerFilter): Document[] {
  const clauses: Document[] = [];
  if (from) clauses.push({ createdAt: { $gte: vietnamDayStart(from) } });
  if (to) clauses.push({ $or: [{ createdAt: { $lt: vietnamDayStart(to, 1) } }, { createdAt: BLANK }] });
  return clauses;
}

function kindClause(type: string): Document {
  switch (type) {
    case 'QUARTER_FEE':
      return QUARTER_FEE;
    case 'GUEST_FEE':
      return { sessionId: PRESENT, payerType: 'GUEST' };
    case 'SESSION_FEE':
      return { sessionId: PRESENT, payerType: { $ne: 'GUEST' } };
    case 'DEBT_PAYMENT':
      return {
        sessionId: BLANK,
        $nor: [QUARTER_FEE],
        $or: [{ quarterSettlementId: PRESENT }, { carryOverId: PRESENT }],
      };
    case 'OTHER_INCOME':
      return { sessionId: BLANK, quarterSettlementId: BLANK, carryOverId: BLANK, $nor: [QUARTER_FEE] };
    default:
      return NOTHING;
  }
}

function onBehalfClause(onBehalf: LedgerFilter['onBehalf']): Document | null {
  if (onBehalf === 'PAID_FOR_OTHERS') return { paidById: PRESENT };
  if (onBehalf === 'COLLECTED_FOR_FUND') {
    return { $or: [{ sourcePaymentId: PRESENT }, { collectedByUserId: PRESENT }] };
  }
  return null;
}

function visibilityClause(actor: Actor): Document {
  return { $or: [{ payerId: actor.id }, { paidById: actor.id }] };
}

export type PaymentListFilter = LedgerFilter & { quarterId?: string; sessionId?: string; active?: boolean };

export function paymentFilter(filter: PaymentListFilter, actor: Actor): Filter<Payment> {
  const clauses: Document[] = [];
  if (!isManager(actor)) clauses.push(visibilityClause(actor));
  if (filter.quarterId) clauses.push({ quarterId: filter.quarterId });
  if (filter.sessionId) clauses.push({ sessionId: filter.sessionId });
  if (filter.active) clauses.push({ status: { $ne: 'CANCELLED' } });
  if (filter.type) clauses.push(kindClause(filter.type));
  if (filter.direction) clauses.push({ direction: filter.direction });
  if (filter.status) clauses.push({ status: filter.status });
  if (filter.userId) clauses.push({ $or: [{ payerId: filter.userId }, { paidById: filter.userId }] });
  const onBehalf = onBehalfClause(filter.onBehalf);
  if (onBehalf) clauses.push(onBehalf);
  clauses.push(...rangeClauses(filter));
  return all(clauses) as Filter<Payment>;
}

export function ownPaymentFilter(quarterId: string, actor: Actor): Filter<Payment> | null {
  if (isManager(actor)) return null;
  return all([{ quarterId }, visibilityClause(actor)]) as Filter<Payment>;
}

export function restrictedPaymentFilter(quarterId: string, filter: LedgerFilter): Filter<Payment> | null {
  if (!filter.userId && !filter.onBehalf) return null;
  const clauses: Document[] = [{ quarterId }];
  if (filter.userId) clauses.push({ payerId: filter.userId });
  const onBehalf = filter.onBehalf === 'COLLECTED_FOR_FUND'
    ? { sourcePaymentId: PRESENT }
    : onBehalfClause(filter.onBehalf);
  if (onBehalf) clauses.push(onBehalf);
  return all(clauses) as Filter<Payment>;
}

export function entryFilter(
  quarterId: string,
  filter: LedgerFilter,
  paymentIdSets: Array<string[] | null>
): Filter<TreasuryEntry> {
  const clauses: Document[] = [{ quarterId, status: 'POSTED' }];
  if (filter.type) clauses.push({ type: filter.type });
  if (filter.direction) clauses.push({ direction: filter.direction });
  for (const ids of paymentIdSets) {
    if (ids) clauses.push({ paymentId: { $in: ids } });
  }
  clauses.push(...rangeClauses(filter));
  return all(clauses) as Filter<TreasuryEntry>;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function storedDate(q: string): string | null {
  const match = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/.exec(q);
  if (!match) return null;
  const [, day, month, year] = match;
  return `${year || ''}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}

export function sessionFilter(filter: {
  quarterId?: string;
  status?: 'OPEN' | 'SETTLED';
  q?: string;
}): Filter<Session> {
  const clauses: Document[] = [];
  if (filter.quarterId) clauses.push({ quarterId: filter.quarterId });
  if (filter.status) clauses.push({ isSettled: filter.status === 'SETTLED' ? true : { $ne: true } });
  if (filter.q) {
    const contains = (value: string) => ({ $regex: escapeRegex(value), $options: 'i' });
    const date = storedDate(filter.q);
    clauses.push({
      $or: [
        { sessionCode: contains(filter.q) },
        { sessionDate: contains(filter.q) },
        { venueName: contains(filter.q) },
        ...(date ? [{ sessionDate: contains(date) }] : []),
      ],
    });
  }
  return all(clauses) as Filter<Session>;
}

export const SESSION_LIST_SORT = { upcomingAt: 1, sessionDate: -1, startTime: -1 } as const;

export function upcomingAt(today: string): Document {
  return {
    upcomingAt: {
      $cond: [
        {
          $and: [
            { $gte: ['$sessionDate', today] },
            { $ne: ['$isSettled', true] },
            { $ne: ['$status', 'CANCELLED'] },
          ],
        },
        { $concat: ['$sessionDate', ' ', '$startTime'] },
        '9999-12-31',
      ],
    },
  };
}

export function auditFilter({ entityType, entityId }: { entityType?: string; entityId?: string }): Filter<AuditLog> {
  const filter: Filter<AuditLog> = {};
  if (entityType) filter.entityType = entityType;
  if (entityId) filter.entityId = entityId;
  return filter;
}
