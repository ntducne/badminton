'use client';

import React, { use, useCallback } from 'react';
import { FormRoute } from '@/components/FormPage';
import { DayOffForm } from '@/components/quarters/DayOffForm';
import { loadOpenQuarter } from '@/components/quarters/load-quarter';

export default function DayOffPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const load = useCallback(() => loadOpenQuarter(id), [id]);
  return (
    <FormRoute load={load} backHref={`/quarters/${id}`}>
      {({ quarter, config, daysOff }, { close, reload }) => (
        <DayOffForm quarter={quarter} config={config} daysOff={daysOff} onClose={close} reload={reload} />
      )}
    </FormRoute>
  );
}
