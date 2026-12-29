import { netPaid, paymentOutstanding, paymentStatus } from './payment-math';
import type { Payment, PaymentStatus } from './types';

const LEGACY_ID = /^(pay-qfee-|migration:quarter-fee:|payment-quarter-)/;

export function isQuarterFeePayment(payment: Payment): boolean {
  if (payment.quarterSettlementId || payment.sessionId || payment.direction !== 'RECEIVABLE') return false;
  return payment.type === 'QUARTER_FEE' || LEGACY_ID.test(payment.id);
}

export function memberFeeStatus(paidAmount: number, fixedCourtFee: number): PaymentStatus {
  if (fixedCourtFee > 0 && paidAmount >= fixedCourtFee) return 'PAID';
  return paidAmount > 0 ? 'PARTIAL' : 'UNPAID';
}

export function buildQuarterFeePayment(input: {
  id: string;
  quarterId: string;
  quarterMemberId: string;
  userId: string;
  userName: string;
  fixedCourtFee: number;
  amount: number;
  confirmedBy: string;
  now: string;
}): Payment {
  const payment: Payment = {
    id: input.id,
    payerType: 'MEMBER',
    payerId: input.userId,
    payerName: input.userName,
    quarterId: input.quarterId,
    quarterMemberId: input.quarterMemberId,
    type: 'QUARTER_FEE',
    direction: 'RECEIVABLE',
    expectedAmount: input.fixedCourtFee || input.amount,
    paidAmount: input.amount,
    refundedAmount: 0,
    method: 'CASH',
    status: 'PENDING',
    confirmedBy: input.confirmedBy,
    confirmedAt: input.now,
    version: 0,
    createdAt: input.now,
    updatedAt: input.now,
  };
  payment.status = paymentStatus(payment);
  return payment;
}

export function planFeeChange(
  payments: Payment[],
  delta: number,
  fixedCourtFee: number
): { updated: Payment[]; createAmount: number } {
  const ordered = [...payments].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const changed = new Map<string, Payment>();
  if (delta < 0) {
    let remaining = -delta;
    for (const payment of ordered) {
      const amount = Math.min(remaining, Math.max(0, netPaid(payment)));
      if (amount <= 0) continue;
      changed.set(payment.id, { ...payment, refundedAmount: (payment.refundedAmount || 0) + amount });
      remaining -= amount;
    }
  }
  const primary = ordered[0];
  if (primary) {
    const next = { ...(changed.get(primary.id) || primary) };
    if (delta > 0) next.paidAmount = (next.paidAmount || 0) + delta;
    next.expectedAmount = fixedCourtFee || netPaid(next);
    if (delta !== 0 || next.expectedAmount !== primary.expectedAmount) changed.set(primary.id, next);
  }
  return {
    updated: [...changed.values()].map((payment) => {
      const next = { ...payment, refundedAmount: payment.refundedAmount || 0 };
      next.status = paymentStatus(next);
      return next;
    }),
    createAmount: delta > 0 && !primary ? delta : 0,
  };
}

export function shouldSupersede(payment: Payment): boolean {
  return isQuarterFeePayment(payment) && paymentOutstanding(payment) > 0;
}

export function supersedePayment(payment: Payment, settlementId: string, now: string): Payment {
  return {
    ...payment,
    status: 'CANCELLED',
    supersededBySettlementId: settlementId,
    cancelledAt: now,
    updatedAt: now,
    version: (payment.version || 0) + 1,
  };
}

export function restoreSupersededPayment(payment: Payment, now: string): Payment {
  const restored: Payment = { ...payment, status: 'PENDING', updatedAt: now, version: (payment.version || 0) + 1 };
  delete restored.supersededBySettlementId;
  delete restored.cancelledAt;
  restored.status = paymentStatus(restored);
  return restored;
}
