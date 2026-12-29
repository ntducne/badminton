import type { Payment, Quarter, QuarterCarryOver, TreasuryEntry } from './types';

export function openingBalance(
  quarters: Pick<Quarter, 'id' | 'startDate' | 'startingBalance'>[],
  entries: Pick<TreasuryEntry, 'quarterId' | 'amount' | 'direction' | 'status'>[],
  quarterId: string
): number {
  const target = quarters.find((quarter) => quarter.id === quarterId);
  if (!target) return 0;
  const earlier = quarters.filter((quarter) => quarter.startDate && target.startDate && quarter.startDate < target.startDate);
  const earlierIds = new Set(earlier.map((quarter) => quarter.id));
  const carried = entries
    .filter((entry) => entry.status === 'POSTED' && earlierIds.has(entry.quarterId))
    .reduce((sum, entry) => sum + (entry.direction === 'IN' ? entry.amount : -entry.amount), 0);
  return (target.startingBalance || 0)
    + earlier.reduce((sum, quarter) => sum + (quarter.startingBalance || 0), 0)
    + carried;
}

export function suggestedFee(totalCost: number, memberCount: number, roundingUnit: number): number {
  if (memberCount <= 0 || totalCost <= 0) return 0;
  return Math.ceil(totalCost / memberCount / roundingUnit) * roundingUnit;
}

export function carryOverPayment(row: QuarterCarryOver, quarterId: string, now: string): Payment {
  return {
    id: `carry:${row.id}`,
    payerType: 'MEMBER',
    payerId: row.userId,
    payerName: row.userName,
    quarterId,
    carryOverId: row.id,
    sourceQuarterId: row.sourceQuarterId,
    direction: row.amount > 0 ? 'RECEIVABLE' : 'PAYABLE',
    expectedAmount: Math.abs(row.amount),
    paidAmount: 0,
    refundedAmount: 0,
    status: 'PENDING',
    reference: `QUARTER_CARRY_OVER:${row.sourceQuarterId}`,
    version: 0,
    createdAt: now,
    updatedAt: now,
  };
}
