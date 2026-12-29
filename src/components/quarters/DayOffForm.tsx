'use client';

import React, { useState } from 'react';
import { FormPage } from '@/components/FormPage';
import { LABELS } from '@/lib/labels';
import type { Quarter } from '@/lib/types';
import { requestJson, useSubmit } from './api';
import { DateField } from './fields';
import { configBody, type QuarterConfig } from './quarter-format';

export function DayOffForm({ quarter, config, daysOff, onClose, reload }: {
  quarter: Quarter;
  config: QuarterConfig;
  daysOff: string[];
  onClose: () => void;
  reload: () => Promise<void>;
}) {
  const [date, setDate] = useState('');
  const { saving, error, submit } = useSubmit(reload);
  const inRange = Boolean(date) && date >= quarter.startDate && date <= quarter.endDate;

  return (
    <FormPage
      title={LABELS.addDayOff}
      error={error}
      saving={saving}
      canSave={inRange}
      onClose={onClose}
      onSave={() => submit(async () => {
        await requestJson(`/api/quarters/${quarter.id}`, 'PUT', {
          ...configBody(quarter, config),
          daysOff: [...new Set([...daysOff, date])],
        });
        onClose();
      })}
    >
      <div className="grid min-w-0 sm:grid-cols-2">
        <DateField label={LABELS.daysOff} value={date} onChange={setDate} min={quarter.startDate} max={quarter.endDate} />
      </div>
    </FormPage>
  );
}
