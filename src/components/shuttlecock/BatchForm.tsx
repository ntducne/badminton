'use client';

import React, { useState } from 'react';
import { Checkbox, Input, addToast } from '@heroui/react';
import { FormPage } from '@/components/FormPage';
import { MoneyField } from '@/components/MoneyField';
import { controlSizeClass, inputClassNames } from '@/components/styles';
import { formatMoney } from '@/lib/calculations';
import { getErrorMessage } from '@/lib/errors';

export function BatchForm({ onClose }: { onClose: () => void }) {
  const [brandName, setBrandName] = useState('');
  const [tubeQuantity, setTubeQuantity] = useState<number | ''>('');
  const [ballsPerTube, setBallsPerTube] = useState<number | ''>(12);
  const [pricePerTube, setPricePerTube] = useState<number | ''>('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [isPaidFromTreasury, setIsPaidFromTreasury] = useState(false);

  const handleSave = async () => {
    if (!brandName.trim()) return void addToast({ title: 'Vui lòng nhập thương hiệu / loại cầu', color: 'danger' });
    if (tubeQuantity === '' || Number(tubeQuantity) <= 0) return void addToast({ title: 'Vui lòng nhập số ống mua hợp lệ', color: 'danger' });
    if (ballsPerTube === '' || Number(ballsPerTube) <= 0) return void addToast({ title: 'Vui lòng nhập số quả / ống hợp lệ', color: 'danger' });
    if (pricePerTube === '' || Number(pricePerTube) <= 0) return void addToast({ title: 'Vui lòng nhập giá mua 1 ống hợp lệ', color: 'danger' });

    try {
      setSubmitting(true);
      const res = await fetch('/api/shuttle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandName: brandName.trim(),
          tubeQuantity: Number(tubeQuantity),
          ballsPerTube: Number(ballsPerTube),
          pricePerTube: Number(pricePerTube),
          notes: notes.trim() || undefined,
          isPaidFromTreasury,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi nhập kho');

      onClose();
    } catch (err: unknown) {
      addToast({ title: getErrorMessage(err, 'Không thể nhập kho cầu'), color: 'danger' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormPage
      title="Nhập Lô Cầu Mới"
      description="Hệ thống tự chia đều: Đơn giá 1 quả = Giá ống / Số quả"
      error=""
      saving={submitting}
      canSave
      saveLabel="Lưu lô nhập kho"
      onClose={onClose}
      onSave={handleSave}
    >
      <Input
        label="Thương hiệu / Loại cầu"
        labelPlacement="outside"
        placeholder="VD: Yonex AS-50, Ba Sao..."
        value={brandName}
        onValueChange={setBrandName}
        variant="bordered"
        radius="md"
        isRequired
        classNames={inputClassNames}
      />

      <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3">
        <Input
          type="number"
          label="Số ống mua"
          labelPlacement="outside"
          placeholder="VD: 5"
          min={1}
          value={tubeQuantity === '' ? '' : String(tubeQuantity)}
          onValueChange={(v) => setTubeQuantity(v === '' ? '' : Number(v))}
          variant="bordered"
          radius="md"
          isRequired
          classNames={inputClassNames}
        />
        <Input
          type="number"
          label="Số quả / ống"
          labelPlacement="outside"
          placeholder="12"
          min={1}
          value={ballsPerTube === '' ? '' : String(ballsPerTube)}
          onValueChange={(v) => setBallsPerTube(v === '' ? '' : Number(v))}
          variant="bordered"
          radius="md"
          isRequired
          classNames={inputClassNames}
        />
        <div className="col-span-2 min-w-0 sm:col-span-1">
          <MoneyField
            label="Giá mua 1 ống (₫)"
            placeholder="VD: 310,000"
            value={pricePerTube === '' ? '' : String(pricePerTube)}
            onChange={(val) => setPricePerTube(val === '' ? '' : Number(val))}
          />
        </div>
      </div>

      {Number(tubeQuantity) > 0 && Number(ballsPerTube) > 0 && Number(pricePerTube) > 0 && (
        <p className="rounded-lg bg-subtle px-3 py-2 text-sm leading-snug text-muted tabular-nums">
          Tổng nhập:{' '}
          <strong className="font-semibold text-ink">
            {Number(tubeQuantity) * Number(ballsPerTube)} quả
          </strong>{' '}
          • Đơn giá:{' '}
          <strong className="font-semibold text-ink">
            {formatMoney(Math.ceil(Number(pricePerTube) / Number(ballsPerTube)))} / quả
          </strong>
        </p>
      )}

      <Input
        label="Ghi chú (người mua / địa điểm)"
        labelPlacement="outside"
        placeholder="VD: Mua ứng tại cửa hàng thể thao"
        value={notes}
        onValueChange={setNotes}
        variant="bordered"
        radius="md"
        classNames={inputClassNames}
      />

      <Checkbox
        isSelected={isPaidFromTreasury}
        onValueChange={setIsPaidFromTreasury}
        size="sm"
        classNames={{
          base: `${controlSizeClass} m-0 h-auto max-w-full items-center p-0 md:h-auto`,
          wrapper: 'before:border-muted',
          label: 'min-w-0 text-sm font-medium leading-snug text-ink',
        }}
      >
        Đã thanh toán trực tiếp từ quỹ (bỏ chọn nếu thành viên mua ứng)
      </Checkbox>
    </FormPage>
  );
}
