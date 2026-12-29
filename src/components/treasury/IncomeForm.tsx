'use client';

import React, { useState } from 'react';
import { requestJson, useSubmit } from '@/components/quarters/api';
import { wholeNumber } from '@/components/quarters/quarter-format';
import { FormPage } from '@/components/FormPage';
import { MoneyField } from '@/components/MoneyField';
import { TextField } from '@/components/session-costs/fields';
import { LABELS } from '@/lib/labels';
import { incomeBody } from './money-format';

export function IncomeForm({ quarterId, onClose, reload }: {
  quarterId: string;
  onClose: () => void;
  reload: () => Promise<unknown>;
}) {
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const { saving, error, submit } = useSubmit(reload);
  const money = wholeNumber(amount, 1);

  return (
    <FormPage
      title={LABELS.addIncome}
      error={error}
      saving={saving}
      canSave={Boolean(description.trim()) && money !== null}
      onClose={onClose}
      onSave={() => submit(async () => {
        await requestJson('/api/treasury', 'POST', incomeBody(quarterId, money!, description));
        onClose();
      })}
    >
      <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <TextField label={LABELS.content} value={description} onChange={setDescription} />
        <MoneyField label={LABELS.amount} value={amount} onChange={setAmount} />
      </div>
    </FormPage>
  );
}
