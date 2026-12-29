'use client';

import React, { use, useCallback } from 'react';
import { FormRoute } from '@/components/FormPage';
import { GenerateForm } from '@/components/quarters/GenerateForm';
import { loadOpenQuarter } from '@/components/quarters/load-quarter';

export default function GenerateSessionsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const load = useCallback(() => loadOpenQuarter(id), [id]);
  return (
    <FormRoute load={load} backHref={`/quarters/${id}`}>
      {(_, { close, reload }) => <GenerateForm quarterId={id} onClose={close} reload={reload} />}
    </FormRoute>
  );
}
