import type { Filter } from 'mongodb';
import type { Payment } from './types';

export function netPaid(payment: Payment): number {
  return (payment.paidAmount || 0) - (payment.refundedAmount || 0);
}

export function paymentOutstanding(payment: Payment): number {
  if (payment.status === 'CANCELLED' || payment.status === 'REFUNDED') return 0;
  return Math.max(0, (payment.expectedAmount || 0) - netPaid(payment));
}

export function paymentStatus(payment: Payment): Payment['status'] {
  if (payment.status === 'CANCELLED') return 'CANCELLED';
  const net = netPaid(payment);
  if ((payment.refundedAmount || 0) > 0 && net === 0) return 'REFUNDED';
  if (net <= 0) return 'PENDING';
  return net >= (payment.expectedAmount || 0) ? 'PAID' : 'PARTIAL';
}

export function paymentStateFilter(payment: Payment): Filter<Payment> {
  const match = (value: unknown) => (value === undefined ? { $exists: false } : value);
  return {
    id: payment.id,
    paidAmount: match(payment.paidAmount),
    refundedAmount: match(payment.refundedAmount),
    status: match(payment.status),
    version: match(payment.version),
  } as Filter<Payment>;
}
