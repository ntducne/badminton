'use client';

import React, { use, useCallback } from 'react';
import { FormRoute } from '@/components/FormPage';
import { requestJson } from '@/components/quarters/api';
import type { PaymentWithOutstanding } from '@/components/treasury/DebtsPanel';
import { PaymentActionForm } from '@/components/treasury/PaymentActionForm';

export default function PaymentActionFormPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = use(params);
  const action = use(searchParams).action;
  const load = useCallback(async () => {
    if (action !== 'CONFIRM' && action !== 'REFUND') throw new Error('Hành động không hợp lệ');
    const { payment } = await requestJson<{ payment: PaymentWithOutstanding }>(
      `/api/payments/${encodeURIComponent(id)}`
    );
    if (payment.status === 'CANCELLED') throw new Error('Khoản thanh toán đã bị hủy');
    if (action === 'CONFIRM' && payment.outstandingAmount <= 0) throw new Error('Hành động không hợp lệ');
    if (action === 'REFUND' && (payment.direction !== 'RECEIVABLE' || payment.paidAmount <= payment.refundedAmount)) {
      throw new Error('Chỉ khoản tiền đã thu mới có thể hoàn');
    }
    return { type: action, payment } as const;
  }, [id, action]);

  return (
    <FormRoute load={load} backHref="/treasury">
      {({ type, payment }, { close, reload }) => (
        <PaymentActionForm type={type} payment={payment} onClose={close} reload={reload} />
      )}
    </FormRoute>
  );
}
