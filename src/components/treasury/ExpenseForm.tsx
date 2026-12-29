'use client';

import React, { useState } from 'react';
import { useActiveUsers } from '@/components/CollectorSelect';
import { requestJson, useSubmit } from '@/components/quarters/api';
import { NotesField } from '@/components/quarters/fields';
import { wholeNumber } from '@/components/quarters/quarter-format';
import { FormPage } from '@/components/FormPage';
import { MoneyField } from '@/components/MoneyField';
import { TextField } from '@/components/session-costs/fields';
import { LABELS } from '@/lib/labels';
import type { GeneralExpense } from '@/lib/types';
import { FundingFields } from './FundingFields';
import { expenseBody, type Funding } from './money-format';

export function ExpenseForm({ quarterId, expense, onClose, reload }: {
  quarterId: string;
  expense: GeneralExpense | null;
  onClose: () => void;
  reload: () => Promise<unknown>;
}) {
  const [title, setTitle] = useState(expense?.title ?? '');
  const [amount, setAmount] = useState(expense ? String(expense.amount) : '');
  const [funding, setFunding] = useState<Funding>({ isPaidFromTreasury: true, payerUserId: '' });
  const [notes, setNotes] = useState(expense?.notes ?? '');
  const users = useActiveUsers(true);
  const { saving, error, submit } = useSubmit(reload);

  const money = wholeNumber(amount, 1);
  const canSave = Boolean(title.trim())
    && (Boolean(expense) || (money !== null && (funding.isPaidFromTreasury || Boolean(funding.payerUserId))));

  const save = () => submit(async () => {
    if (expense) {
      await requestJson(`/api/expenses/${expense.id}`, 'PUT', {
        version: expense.version,
        title: title.trim(),
        notes: notes.trim(),
      });
    } else {
      await requestJson('/api/expenses', 'POST', expenseBody({ quarterId, title, amount: money!, funding, notes }));
    }
    onClose();
  });

  return (
    <FormPage
      title={expense ? LABELS.editExpense : LABELS.addExpense}
      error={error}
      saving={saving}
      canSave={canSave}
      onClose={onClose}
      onSave={save}
    >
      <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <TextField label={LABELS.content} value={title} onChange={setTitle} />
        <MoneyField
          label={LABELS.amount}
          value={amount}
          onChange={setAmount}
          isDisabled={Boolean(expense)}
        />
      </div>
      {!expense && (
        <div className="grid min-w-0 items-start gap-3 border-t border-line pt-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <FundingFields users={users} value={funding} onChange={setFunding} />
        </div>
      )}
      <NotesField value={notes} onChange={setNotes} />
    </FormPage>
  );
}
