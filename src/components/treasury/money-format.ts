import { LABELS } from '../../lib/labels';
import { todayInVietnam } from '../../lib/schedule-dates';
import type {
  Payment, PaymentDirection, PaymentRecordStatus, Quarter, SpendRecord, TreasuryDirection, TreasuryEntry,
  TreasuryEntryType,
} from '../../lib/types';
import { formatDate } from '../quarters/quarter-format';

export type DirectionFilter = 'ALL' | TreasuryDirection;
export type PaymentFilter = 'ALL' | PaymentDirection;
export type OnBehalfFilter = 'ALL' | 'PAID_FOR_OTHERS' | 'COLLECTED_FOR_FUND';

export function paymentStatusWord(direction: PaymentDirection, status: PaymentRecordStatus): string {
  if (status === 'CANCELLED') return LABELS.cancelled;
  if (status === 'PARTIAL') return LABELS.outstanding;
  if (direction === 'PAYABLE') return status === 'PENDING' ? LABELS.notRefunded : LABELS.refunded;
  if (status === 'PENDING') return LABELS.unpaid;
  return status === 'PAID' ? LABELS.paid : LABELS.refunded;
}

const ENTRY_TYPE_NAMES: Record<Exclude<TreasuryEntryType, 'ADJUSTMENT'>, string> = {
  QUARTER_FEE: LABELS.quarterFee,
  GUEST_PAYMENT: LABELS.guestPayment,
  MEMBER_PAYMENT: LABELS.memberPayment,
  COURT_EXPENSE: LABELS.courtExpense,
  SHUTTLE_PURCHASE: LABELS.shuttlePurchase,
  ADVANCE_REFUND: LABELS.advanceRefund,
  MEMBER_REFUND: LABELS.memberRefund,
  OTHER_EXPENSE: LABELS.otherSpending,
  REVERSAL: LABELS.entryCancelled,
};

export function entryTypeName(type: TreasuryEntryType, direction: TreasuryDirection): string {
  if (type === 'ADJUSTMENT') return direction === 'IN' ? LABELS.otherIncome : LABELS.otherSpending;
  return ENTRY_TYPE_NAMES[type];
}

export function breakdownLines(
  byType: Partial<Record<TreasuryEntryType, number>> | undefined,
  direction: TreasuryDirection
) {
  return (Object.entries(byType ?? {}) as Array<[TreasuryEntryType, number]>)
    .map(([type, amount]) => ({ type, label: entryTypeName(type, direction), amount }))
    .sort((a, b) => b.amount - a.amount);
}

export function vietnamDate(createdAt: string | undefined): string {
  return createdAt ? formatDate(todayInVietnam(new Date(createdAt))) : '';
}

export function entrySubtitle(
  entry: Pick<TreasuryEntry, 'type' | 'direction' | 'createdAt' | 'createdByName'>
): string {
  return [entryTypeName(entry.type, entry.direction), vietnamDate(entry.createdAt), entry.createdByName]
    .filter(Boolean)
    .join(' • ');
}

export function canReverse(entry: Pick<TreasuryEntry, 'type'> & { isReversed: boolean }): boolean {
  return entry.type === 'ADJUSTMENT' && !entry.isReversed;
}

export function sortSpend<T extends Pick<SpendRecord, 'status'>>(records: T[]): T[] {
  return [...records].sort((a, b) => Number(a.status === 'CANCELLED') - Number(b.status === 'CANCELLED'));
}

export function fundingBadge(
  record: Pick<SpendRecord, 'isPaidFromTreasury' | 'payerName' | 'paymentId'>,
  payments: Pick<Payment, 'id' | 'status'>[]
): string {
  if (record.isPaidFromTreasury) return LABELS.fromFund;
  const payment = payments.find((item) => item.id === record.paymentId);
  const payer = `${LABELS.advancedCost}: ${record.payerName ?? ''}`;
  return payment ? `${payer} • ${paymentStatusWord('PAYABLE', payment.status)}` : payer;
}

export function defaultQuarterId(quarters: Pick<Quarter, 'id' | 'status' | 'year' | 'quarterNumber'>[]): string {
  const latest = [...quarters].sort((a, b) => b.year - a.year || b.quarterNumber - a.quarterNumber);
  return (latest.find((quarter) => quarter.status === 'ACTIVE') ?? latest[0])?.id ?? '';
}

export type Funding = { isPaidFromTreasury: boolean; payerUserId: string };

function spendBody(quarterId: string, amount: number, funding: Funding, notes: string) {
  return {
    quarterId,
    amount,
    isPaidFromTreasury: funding.isPaidFromTreasury,
    ...(funding.isPaidFromTreasury ? {} : { payerUserId: funding.payerUserId }),
    notes: notes.trim(),
  };
}

export function courtRentalBody(input: {
  quarterId: string;
  venueId: string;
  periodStart: string;
  periodEnd: string;
  amount: number;
  funding: Funding;
  notes: string;
}) {
  return {
    ...spendBody(input.quarterId, input.amount, input.funding, input.notes),
    venueId: input.venueId,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
  };
}

export function expenseBody(input: {
  quarterId: string;
  title: string;
  amount: number;
  funding: Funding;
  notes: string;
}) {
  return { ...spendBody(input.quarterId, input.amount, input.funding, input.notes), title: input.title.trim() };
}

export function incomeBody(quarterId: string, amount: number, description: string) {
  return { action: 'ADJUSTMENT', direction: 'IN', quarterId, amount, description: description.trim() } as const;
}

export function reverseBody(entryId: string, reason: string) {
  return { action: 'REVERSE', entryId, description: reason.trim() } as const;
}

export function paymentsQuery(onBehalf: OnBehalfFilter, direction: PaymentFilter = 'ALL'): string {
  const params = new URLSearchParams({ active: 'true' });
  if (direction !== 'ALL') params.set('direction', direction);
  if (onBehalf !== 'ALL') params.set('onBehalf', onBehalf);
  return `/api/payments?${params.toString()}`;
}

export function treasuryQuery(quarterId: string): string {
  return quarterId ? `/api/treasury?${new URLSearchParams({ quarterId }).toString()}` : '/api/treasury';
}

export function entriesQuery(
  quarterId: string,
  direction: DirectionFilter = 'ALL',
  onBehalf: OnBehalfFilter = 'ALL'
): string {
  const params = new URLSearchParams({ quarterId });
  if (direction !== 'ALL') params.set('direction', direction);
  if (onBehalf !== 'ALL') params.set('onBehalf', onBehalf);
  return `/api/treasury/entries?${params.toString()}`;
}
