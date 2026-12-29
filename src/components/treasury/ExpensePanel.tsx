'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import type { Confirm } from '@/components/confirm';
import { SectionHeader } from '@/components/ui';
import { LABELS } from '@/lib/labels';
import type { GeneralExpense, Payment } from '@/lib/types';
import { vietnamDate } from './money-format';
import { SpendList } from './SpendList';
import { useCancelSpend } from './useCancelSpend';

export function ExpensePanel({ formHref, expenses, payments, canManage, confirm, reload }: {
  formHref: (id: string) => string;
  expenses: GeneralExpense[];
  payments: Payment[];
  canManage: boolean;
  confirm: Confirm;
  reload: () => Promise<unknown>;
}) {
  const router = useRouter();
  const { cancelling, cancel } = useCancelSpend('/api/expenses', confirm, reload);

  return (
    <div className="min-w-0 space-y-2.5">
      <SectionHeader title={LABELS.otherSpending} />
      <SpendList
        label={LABELS.otherSpending}
        leadingColumns={[
          {
            key: 'content',
            label: LABELS.content,
            className: '[overflow-wrap:anywhere]',
            render: (expense) => <span className="font-semibold">{expense.title}</span>,
          },
          {
            key: 'date',
            label: LABELS.date,
            className: 'whitespace-nowrap tabular-nums',
            render: (expense) => vietnamDate(expense.createdAt),
          },
        ]}
        records={expenses}
        payments={payments}
        emptyText={LABELS.noExpenses}
        titleOf={(expense) => expense.title}
        dateOf={(expense) => vietnamDate(expense.createdAt)}
        canManage={canManage}
        busy={cancelling}
        onEdit={(expense) => router.push(formHref(expense.id))}
        onCancel={(expense) => cancel(expense, expense.title)}
      />
    </div>
  );
}
