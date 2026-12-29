import { todayInVietnam } from './schedule-dates';
import { isQuarterFeePayment } from './quarter-fee';
import type { Payment, PaymentType, TreasuryEntry, TreasuryEntryType } from './types';

export type LedgerFilter = {
  type?: string;
  direction?: string;
  status?: string;
  from?: string;
  to?: string;
  userId?: string;
  onBehalf?: 'PAID_FOR_OTHERS' | 'COLLECTED_FOR_FUND';
};

function inRange(createdAt: string, filter: LedgerFilter): boolean {
  if (!filter.from && !filter.to) return true;
  const day = createdAt ? todayInVietnam(new Date(createdAt)) : '';
  return (!filter.from || day >= filter.from) && (!filter.to || day <= filter.to);
}

export function paymentKind(payment: Payment): PaymentType {
  if (isQuarterFeePayment(payment)) return 'QUARTER_FEE';
  if (payment.sessionId) return payment.payerType === 'GUEST' ? 'GUEST_FEE' : 'SESSION_FEE';
  return payment.quarterSettlementId || payment.carryOverId ? 'DEBT_PAYMENT' : 'OTHER_INCOME';
}

export function matchesOnBehalf(payment: Payment, onBehalf: LedgerFilter['onBehalf']): boolean {
  if (onBehalf === 'PAID_FOR_OTHERS') return Boolean(payment.paidById);
  if (onBehalf === 'COLLECTED_FOR_FUND') return Boolean(payment.sourcePaymentId || payment.collectedByUserId);
  return true;
}

export function filterPayments<T extends Payment>(payments: T[], filter: LedgerFilter): T[] {
  return payments.filter((payment) => (!filter.type || paymentKind(payment) === filter.type)
    && (!filter.direction || payment.direction === filter.direction)
    && (!filter.status || payment.status === filter.status)
    && (!filter.userId || payment.payerId === filter.userId || payment.paidById === filter.userId)
    && matchesOnBehalf(payment, filter.onBehalf)
    && inRange(payment.createdAt, filter));
}

export function filterEntries(entries: TreasuryEntry[], payments: Payment[], filter: LedgerFilter): TreasuryEntry[] {
  const restricted = filter.userId || filter.onBehalf
    ? new Set(payments
      .filter((payment) => (!filter.userId || payment.payerId === filter.userId)
        && (filter.onBehalf === 'COLLECTED_FOR_FUND'
          ? Boolean(payment.sourcePaymentId)
          : matchesOnBehalf(payment, filter.onBehalf)))
      .map((payment) => payment.id))
    : null;
  return entries.filter((entry) => (!filter.type || entry.type === filter.type)
    && (!filter.direction || entry.direction === filter.direction)
    && (!restricted || Boolean(entry.paymentId && restricted.has(entry.paymentId)))
    && inRange(entry.createdAt, filter));
}

export function ledgerTotals(entries: TreasuryEntry[]) {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const incomeByType: Partial<Record<TreasuryEntryType, number>> = {};
  const expenseByType: Partial<Record<TreasuryEntryType, number>> = {};
  let totalIncome = 0;
  let totalExpense = 0;
  for (const entry of entries) {
    const original = entry.type === 'REVERSAL' && entry.reversesEntryId ? byId.get(entry.reversesEntryId) : undefined;
    const { type, direction } = original ?? entry;
    const amount = original ? -entry.amount : entry.amount;
    const target = direction === 'IN' ? incomeByType : expenseByType;
    const total = (target[type] || 0) + amount;
    if (total === 0) delete target[type];
    else target[type] = total;
    if (direction === 'IN') totalIncome += amount;
    else totalExpense += amount;
  }
  return { incomeByType, expenseByType, totalIncome, totalExpense };
}
