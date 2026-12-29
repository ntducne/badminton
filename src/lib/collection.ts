import { paymentOutstanding } from './payment-math';
import type { Payment } from './types';

export function collectionPayment(
  source: Payment,
  collector: { id: string; name: string },
  amount: number,
  id: string,
  now: string
): Payment {
  return {
    id,
    payerType: 'MEMBER',
    payerId: collector.id,
    payerName: collector.name,
    sourcePaymentId: source.id,
    ...(source.quarterId ? { quarterId: source.quarterId } : {}),
    direction: 'RECEIVABLE',
    expectedAmount: amount,
    paidAmount: 0,
    refundedAmount: 0,
    status: 'PENDING',
    dueAt: new Date(new Date(now).getTime() + 7 * 86_400_000).toISOString(),
    version: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export function pendingCollected(collections: Payment[]): number {
  return collections.reduce((sum, payment) => sum + paymentOutstanding(payment), 0);
}
