'use client';

import React, { use, useCallback } from 'react';
import { FormRoute } from '@/components/FormPage';
import { requestJson } from '@/components/quarters/api';
import { ExpenseForm } from '@/components/treasury/ExpenseForm';
import { loadOpenQuarter } from '@/components/treasury/loadOpenQuarter';
import type { GeneralExpense } from '@/lib/types';

export default function ExpenseFormPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = use(params);
  const query = use(searchParams).quarterId;
  const quarterId = typeof query === 'string' ? query : '';
  const load = useCallback(async () => {
    await loadOpenQuarter(quarterId);
    if (id === 'new') return { expense: null };
    const { expenses } = await requestJson<{ expenses: GeneralExpense[] }>(
      `/api/expenses?quarterId=${encodeURIComponent(quarterId)}`
    );
    const expense = expenses.find((item) => item.id === id && item.status !== 'CANCELLED');
    if (!expense) throw new Error('Dữ liệu không hợp lệ');
    return { expense };
  }, [id, quarterId]);

  return (
    <FormRoute load={load} backHref={`/treasury?tab=EXPENSES&quarterId=${encodeURIComponent(quarterId)}`}>
      {({ expense }, { close, reload }) => (
        <ExpenseForm quarterId={quarterId} expense={expense} onClose={close} reload={reload} />
      )}
    </FormRoute>
  );
}
