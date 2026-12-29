'use client';

import React from 'react';
import { FormRoute } from '@/components/FormPage';
import { requestJson } from '@/components/quarters/api';
import { QuarterForm } from '@/components/quarters/QuarterForm';
import type { Quarter } from '@/lib/types';

const load = async () => (await requestJson<{ quarters: Quarter[] }>('/api/quarters')).quarters;

export default function NewQuarterPage() {
  return (
    <FormRoute load={load} backHref="/quarters">
      {(quarters, { close, reload }) => <QuarterForm quarters={quarters} onClose={close} onConflict={reload} />}
    </FormRoute>
  );
}
