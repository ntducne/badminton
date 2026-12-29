import { NextResponse } from 'next/server';
import type { Filter } from 'mongodb';
import { ledgerQuerySchema, pagedPaymentsQuerySchema, parseQuery } from '@/lib/api-validation';
import { getDb } from '@/lib/db';
import { findPage } from '@/lib/find-page';
import { requireUser, route } from '@/lib/http';
import { filterPayments } from '@/lib/ledger-filters';
import { paymentFilter } from '@/lib/list-filters';
import { paymentOutstanding } from '@/lib/payment-math';
import { visiblePayments } from '@/lib/policy';
import type { Payment } from '@/lib/types';

function withBalance(payment: Payment) {
  return {
    ...payment,
    outstandingAmount: paymentOutstanding(payment),
    isOverdue: Boolean(
      payment.dueAt
      && new Date(payment.dueAt).getTime() < Date.now()
      && paymentOutstanding(payment) > 0
    ),
  };
}

export const GET = route('Lỗi tải công nợ', async (req) => {
  const user = await requireUser();
  const collection = (await getDb()).collection<Payment>('payments');

  if (new URL(req.url).searchParams.get('page')) {
    const { page, pageSize, direction, ...query } = parseQuery(req.url, pagedPaymentsQuerySchema);
    const filters = { ...query, active: query.active === 'true' };
    const [{ items, pagination }, all, receivable, payable] = await Promise.all([
      findPage(collection, paymentFilter({ ...filters, direction }, user), { createdAt: -1 }, { page, pageSize }),
      collection.countDocuments(paymentFilter(filters, user)),
      collection.countDocuments(paymentFilter({ ...filters, direction: 'RECEIVABLE' }, user)),
      collection.countDocuments(paymentFilter({ ...filters, direction: 'PAYABLE' }, user)),
    ]);
    return NextResponse.json({
      payments: items.map(withBalance),
      pagination,
      counts: { ALL: all, RECEIVABLE: receivable, PAYABLE: payable },
    });
  }

  const { quarterId, sessionId, ...query } = parseQuery(req.url, ledgerQuerySchema);
  const filter: Filter<Payment> = {};
  if (quarterId) filter.quarterId = quarterId;
  if (sessionId) filter.sessionId = sessionId;

  const all = await collection
    .find(filter, { projection: { _id: 0 } })
    .sort({ createdAt: -1 })
    .toArray();
  const payments = filterPayments(visiblePayments(all, user), query);
  return NextResponse.json({ payments: payments.map(withBalance) });
});
