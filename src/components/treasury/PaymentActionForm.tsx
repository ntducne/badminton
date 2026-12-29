'use client';

import React, { useState } from 'react';
import { CollectorSelect, useActiveUsers } from '@/components/CollectorSelect';
import { FormPage } from '@/components/FormPage';
import { MoneyField } from '@/components/MoneyField';
import { fieldGridClass } from '@/components/session-costs/fields';
import { getErrorMessage } from '@/lib/errors';
import type { PaymentActionType, PaymentWithOutstanding } from './DebtsPanel';

export function PaymentActionForm({ type, payment, onClose, reload }: {
  type: PaymentActionType;
  payment: PaymentWithOutstanding;
  onClose: () => void;
  reload: () => Promise<unknown>;
}) {
  const users = useActiveUsers(true);
  const [amount, setAmount] = useState<number | ''>(
    type === 'CONFIRM' ? payment.outstandingAmount : payment.paidAmount - payment.refundedAmount
  );
  const [collectorId, setCollectorId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const canChooseCollector = type === 'CONFIRM' && payment.direction === 'RECEIVABLE' && !payment.sourcePaymentId;

  const handleSave = async () => {
    const value = Number(amount);
    if (!Number.isInteger(value) || value <= 0) {
      setError('Số tiền không hợp lệ');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const response = await fetch(`/api/payments/${encodeURIComponent(payment.id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: type,
          amount: value,
          method: 'BANK_TRANSFER',
          ...(canChooseCollector && collectorId ? { collectedByUserId: collectorId } : {}),
        }),
      });
      const body = await response.json();
      if (response.status === 409) await reload();
      if (!response.ok) throw new Error(body.error || 'Thao tác không thành công');

      onClose();
    } catch (err: unknown) {
      setSubmitting(false);
      setError(getErrorMessage(err));
    }
  };

  return (
    <FormPage
      title={type === 'CONFIRM'
        ? payment.direction === 'RECEIVABLE'
          ? 'Xác nhận thu tiền'
          : 'Xác nhận trả tiền'
        : 'Xác nhận hoàn tiền'}
      description={(
        <>
          Người liên quan:{' '}
          <strong className="font-semibold text-ink">
            {payment.payerName}
          </strong>
        </>
      )}
      error={error}
      saving={submitting}
      canSave
      saveLabel={submitting ? 'Đang xử lý...' : 'Xác nhận'}
      onClose={onClose}
      onSave={handleSave}
    >
      <div className="grid min-w-0 items-end gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className={fieldGridClass}>
          <MoneyField
            label="Số tiền (VNĐ)"
            value={amount ? String(amount) : ''}
            onChange={(val) => setAmount(val === '' ? '' : Number(val))}
          />
          {canChooseCollector && (
            <CollectorSelect
              users={users}
              value={collectorId}
              onChange={setCollectorId}
            />
          )}
        </div>
        <p className="text-sm leading-snug text-muted lg:pb-1">
          Giao dịch sẽ được cập nhật trực tiếp vào sổ quỹ chung và lịch sử thu chi.
        </p>
      </div>
    </FormPage>
  );
}
