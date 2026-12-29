import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { parseQuery, vietQrQuerySchema } from '@/lib/api-validation';
import { getDb } from '@/lib/db';
import { forbidden, requireUser, route } from '@/lib/http';
import { paymentOutstanding } from '@/lib/payment-math';
import { visiblePayments } from '@/lib/policy';
import { loadSessionSummary } from '@/lib/session-summary-loader';
import type { Payment } from '@/lib/types';

const asciiInfo = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^a-zA-Z0-9 ]/g, '').trim().slice(0, 80);

export const GET = route('Lỗi sinh mã VietQR', async (req) => {
  const user = await requireUser();
  const query = parseQuery(req.url, vietQrQuerySchema);
  let amount: number | undefined = query.amount;
  let { description } = query;

  if (query.paymentId) {
    const payment = await (await getDb()).collection<Payment>('payments').findOne({ id: query.paymentId });
    if (!payment || payment.direction !== 'RECEIVABLE' || payment.status === 'CANCELLED') {
      return NextResponse.json({ error: 'Khoản phải thu không tồn tại hoặc đã bị hủy' }, { status: 404 });
    }
    if (visiblePayments([payment], user).length === 0) throw forbidden();
    amount = paymentOutstanding(payment);
    description = asciiInfo(`${payment.payerName} ${payment.sessionId || payment.quarterId || 'cau long'}`);
    if (amount <= 0) return NextResponse.json({ error: 'Khoản thanh toán đã hoàn tất' }, { status: 409 });
  } else if (query.sessionId) {
    const summary = await loadSessionSummary(await getDb(), query.sessionId, user);
    if (!summary) return NextResponse.json({ error: 'Không tìm thấy buổi đánh' }, { status: 404 });
    const group = summary.groups
      .find((item) => item.payerParticipantId === query.payerParticipantId);
    if (!group) throw forbidden();
    amount = group.outstandingAmount;
    description = asciiInfo(`${group.payerName} ${summary.session.sessionCode}`);
    if (amount <= 0) return NextResponse.json({ error: 'Khoản thanh toán đã hoàn tất' }, { status: 409 });
  }

  const bankId = process.env.VIETQR_BANK_ID;
  const accountNo = process.env.VIETQR_ACCOUNT_NO;
  const accountName = process.env.VIETQR_ACCOUNT_NAME;
  if (!bankId || !accountNo || !accountName) {
    return NextResponse.json({ error: 'VietQR chưa được cấu hình trên server' }, { status: 503 });
  }

  const vietQrUrl = `https://img.vietqr.io/image/${bankId}-${accountNo}-${amount ? 'compact2' : 'compact'}.jpg?${amount ? `amount=${amount}&` : ''}addInfo=${encodeURIComponent(description)}&accountName=${encodeURIComponent(accountName)}`;
  const qrDataUrl = await QRCode.toDataURL(vietQrUrl, {
    width: 320,
    margin: 1,
    color: { dark: '#0b3b24', light: '#ffffff' },
  });

  return NextResponse.json({
    success: true,
    vietQrUrl,
    qrDataUrl,
    bankId,
    accountNo,
    accountName,
    amount: amount ?? null,
    description,
  });
});
