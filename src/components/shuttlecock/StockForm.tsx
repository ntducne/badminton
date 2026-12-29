'use client';

import React, { useState } from 'react';
import { Input } from '@heroui/react';
import { FormPage } from '@/components/FormPage';
import { inputClassNames } from '@/components/styles';
import { getErrorMessage } from '@/lib/errors';
import type { ShuttlecockBatch } from '@/lib/types';

export type StockAction = 'DAMAGED' | 'ADJUSTMENT';

export function StockForm({ action, batch, onClose }: {
  action: StockAction;
  batch: ShuttlecockBatch;
  onClose: () => void;
}) {
  const [value, setValue] = useState<number | ''>(action === 'DAMAGED' ? 1 : batch.remainingBalls);
  const [reason, setReason] = useState(action === 'DAMAGED' ? 'Cầu hỏng khi chơi' : 'Kiểm kê định kỳ');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    const amount = Number(value);
    if (!Number.isInteger(amount) || amount < 0) {
      setError('Số lượng không hợp lệ');
      return;
    }
    if (!reason.trim()) {
      setError('Vui lòng nhập lý do điều chỉnh');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const response = await fetch('/api/shuttle', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          action === 'DAMAGED'
            ? {
                action,
                batchId: batch.id,
                quantity: amount,
                reason: reason.trim(),
                version: batch.version || 0,
              }
            : {
                action,
                batchId: batch.id,
                newRemaining: amount,
                reason: reason.trim(),
                version: batch.version || 0,
              }
        ),
      });

      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Không thể điều chỉnh kho');

      onClose();
    } catch (reasonValue: unknown) {
      setSubmitting(false);
      setError(getErrorMessage(reasonValue));
    }
  };

  return (
    <FormPage
      title={action === 'DAMAGED' ? 'Ghi nhận cầu hỏng / mất' : 'Kiểm kê điều chỉnh kho'}
      description={(
        <>
          Lô cầu:{' '}
          <strong className="font-semibold text-ink">
            {batch.brandName}
          </strong>{' '}
          ({batch.batchCode})
        </>
      )}
      error={error}
      saving={submitting}
      canSave
      saveLabel={submitting ? 'Đang lưu...' : 'Xác nhận'}
      onClose={onClose}
      onSave={handleSave}
    >
      <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Input
          type="number"
          label={
            action === 'DAMAGED'
              ? 'Số quả hỏng / mất'
              : 'Số quả thực tế còn lại'
          }
          labelPlacement="outside"
          min={0}
          value={value === '' ? '' : String(value)}
          onValueChange={(v) => setValue(v === '' ? '' : Number(v))}
          variant="bordered"
          radius="md"
          isRequired
          classNames={inputClassNames}
        />

        <Input
          label="Lý do điều chỉnh"
          labelPlacement="outside"
          placeholder="VD: Cầu bị gãy cánh trong buổi tập..."
          value={reason}
          onValueChange={setReason}
          variant="bordered"
          radius="md"
          isRequired
          classNames={inputClassNames}
        />
      </div>
    </FormPage>
  );
}
