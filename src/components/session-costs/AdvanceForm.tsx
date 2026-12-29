'use client';

import React, { useState } from 'react';
import { Select, SelectItem } from '@heroui/react';
import { SessionForm } from '@/components/sessions/SessionForm';
import { LABELS } from '@/lib/labels';
import type { ExpenseAdvance, ExpenseCategory, Session } from '@/lib/types';
import { participantOfUser, saveAdvance, type CostChange } from './costs';
import { MoneyField } from '@/components/MoneyField';
import { advanceFieldsClass } from '@/components/sessions/layout';
import { PayerSelect, selectClassNames } from './fields';
import { newStamp } from './useSaveCosts';

export const categoryLabels: Record<ExpenseCategory, string> = {
  COURT: LABELS.court,
  SHUTTLE: LABELS.shuttle,
  DRINK: LABELS.drink,
  OTHER: LABELS.other,
};

export function AdvanceForm({ session, advance, error, saving, onClose, onSave }: {
  session: Session;
  advance?: ExpenseAdvance;
  error: string;
  saving: boolean;
  onClose: () => void;
  onSave: (change: (current: Session) => CostChange) => void;
}) {
  const [payerId, setPayerId] = useState(
    advance ? participantOfUser(session.participants, advance.userId)?.id ?? '' : ''
  );
  const [category, setCategory] = useState<ExpenseCategory | ''>(advance?.category ?? '');
  const [amount, setAmount] = useState(advance ? String(advance.amount) : '');
  const money = Number(amount);
  const canSave = Boolean(payerId && category) && Number.isInteger(money) && money > 0;

  const submit = () => {
    if (!category) return;
    const stamp = newStamp();
    const form = { id: advance?.id, payerId, category, amount: money };
    onSave((current) => saveAdvance(current, form, stamp));
  };

  return (
    <SessionForm
      title="Thành Viên Ứng Tiền"
      error={error}
      saving={saving}
      canSave={canSave}
      onClose={onClose}
      onSave={submit}
    >
      <div className={advanceFieldsClass}>
        <PayerSelect participants={session.participants} value={payerId} onChange={setPayerId} isRequired />
        <Select
          label={LABELS.category}
          labelPlacement="outside"
          placeholder=" "
          isRequired
          disallowEmptySelection
          selectedKeys={category ? [category] : []}
          onSelectionChange={(keys) => setCategory(keys === 'all' ? '' : String([...keys][0] ?? '') as ExpenseCategory)}
          variant="bordered"
          classNames={selectClassNames}
        >
          {Object.entries(categoryLabels).map(([key, label]) => <SelectItem key={key}>{label}</SelectItem>)}
        </Select>
        <MoneyField label={LABELS.amount} value={amount} onChange={setAmount} />
      </div>
    </SessionForm>
  );
}
