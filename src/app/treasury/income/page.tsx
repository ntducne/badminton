'use client';

import React, { use, useCallback } from 'react';
import { FormRoute } from '@/components/FormPage';
import { IncomeForm } from '@/components/treasury/IncomeForm';
import { loadOpenQuarter } from '@/components/treasury/loadOpenQuarter';

export default function IncomeFormPage({ searchParams }: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const query = use(searchParams).quarterId;
  const quarterId = typeof query === 'string' ? query : '';
  const load = useCallback(() => loadOpenQuarter(quarterId), [quarterId]);

  return (
    <FormRoute load={load} backHref={`/treasury?tab=LEDGER&quarterId=${encodeURIComponent(quarterId)}`}>
      {(quarter, { close, reload }) => <IncomeForm quarterId={quarter.id} onClose={close} reload={reload} />}
    </FormRoute>
  );
}
