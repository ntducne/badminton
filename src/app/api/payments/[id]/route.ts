import { NextResponse } from 'next/server';
import { parseJsonBody, paymentActionSchema } from '@/lib/api-validation';
import { getDb } from '@/lib/db';
import { applyPaymentAction, cancelCollection, setPaymentPayer } from '@/lib/finance-service';
import { forbidden, requestIdOf, requireManager, requireUser, route } from '@/lib/http';
import { paymentOutstanding } from '@/lib/payment-math';
import { visiblePayments } from '@/lib/policy';
import type { Payment } from '@/lib/types';

export const GET = route<{ id: string }>('Lỗi tải công nợ', async (_req, { id }) => {
  const user = await requireUser();
  const payment = await (await getDb()).collection<Payment>('payments').findOne({ id }, { projection: { _id: 0 } });
  if (!payment) return NextResponse.json({ error: 'Không tìm thấy khoản thanh toán' }, { status: 404 });
  if (visiblePayments([payment], user).length === 0) throw forbidden();
  return NextResponse.json({ payment: { ...payment, outstandingAmount: paymentOutstanding(payment) } });
});

export const POST = route<{ id: string }>('Lỗi cập nhật thanh toán', async (req, { id }) => {
  const user = await requireManager();
  const body = await parseJsonBody(req, paymentActionSchema);
  const requestId = requestIdOf(req);
  const payment = body.action === 'SET_PAYER'
    ? await setPaymentPayer(id, body.paidByParticipantId, user, requestId)
    : body.action === 'CANCEL_COLLECTION'
    ? await cancelCollection(id, user, requestId)
    : await applyPaymentAction(
      id, body.action, body.amount, body.method, body.reference, user, requestId,
      body.action === 'CONFIRM' ? body.collectedByUserId : undefined
    );
  return NextResponse.json({ success: true, payment });
});
