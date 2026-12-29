'use client';

import React, { use, useCallback } from 'react';
import { FormRoute } from '@/components/FormPage';
import { ConfigForm } from '@/components/quarters/ConfigForm';
import { loadOpenQuarter } from '@/components/quarters/load-quarter';

export default function QuarterConfigPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const load = useCallback(() => loadOpenQuarter(id), [id]);
  return (
    <FormRoute load={load} backHref={`/quarters/${id}`}>
      {({ quarter, config }, { close, reload }) => (
        <ConfigForm quarter={quarter} config={config} onClose={close} reload={reload} />
      )}
    </FormRoute>
  );
}
