'use client';

import React, { useState } from 'react';
import { FormPage } from '@/components/FormPage';
import { useRouter } from 'next/navigation';
import { Select, SelectItem } from '@heroui/react';
import { MoneyField } from '@/components/MoneyField';
import { fieldGridClass, NumberField } from '@/components/session-costs/fields';
import { selectClassNames } from '@/components/styles';
import { LABELS } from '@/lib/labels';
import type { Quarter } from '@/lib/types';
import { requestJson, useSubmit } from './api';
import { DateField } from './fields';
import { defaultNewQuarter, quarterBounds, wholeNumber } from './quarter-format';

export function QuarterForm({ quarters, onClose, onConflict }: {
  quarters: Quarter[];
  onClose: () => void;
  onConflict: () => Promise<unknown>;
}) {
  const router = useRouter();
  const [initial] = useState(() => defaultNewQuarter(quarters));
  const [quarterNumber, setQuarterNumber] = useState(initial.quarterNumber);
  const [year, setYear] = useState(String(initial.year));
  const [dates, setDates] = useState(() => quarterBounds(initial.year, initial.quarterNumber));
  const [balance, setBalance] = useState('0');
  const [source, setSource] = useState(quarters[0]?.id ?? '');
  const [created, setCreated] = useState(false);
  const { saving, error, submit } = useSubmit(onConflict);

  const validYear = wholeNumber(year, 2000, 2100);
  const startingBalance = wholeNumber(balance);
  const invalidRange = Boolean(dates.startDate && dates.endDate && dates.endDate < dates.startDate);

  const refill = (nextYear: string, nextQuarter: number) => {
    const value = wholeNumber(nextYear, 2000, 2100);
    if (value !== null) setDates(quarterBounds(value, nextQuarter));
  };

  const save = () => submit(async () => {
    const data = await requestJson<{ quarter: Quarter }>('/api/quarters', 'POST', {
      year: validYear,
      quarterNumber,
      ...dates,
      startingBalance,
      ...(source ? { copyMembersFromQuarterId: source } : {}),
    });
    setCreated(true);
    router.replace(`/quarters/${data.quarter.id}`);
  });

  return (
    <FormPage
      title={LABELS.createQuarter}
      error={error}
      saving={saving || created}
      canSave={validYear !== null && startingBalance !== null && Boolean(dates.startDate && dates.endDate) && !invalidRange}
      onClose={onClose}
      onSave={save}
    >
      <div className="grid min-w-0 gap-3 lg:grid-cols-2">
        <div className="grid min-w-0 grid-cols-2 gap-3">
          <Select
            label={LABELS.quarter}
            labelPlacement="outside"
            selectedKeys={[String(quarterNumber)]}
            onSelectionChange={(keys) => {
              if (keys === 'all') return;
              const next = Number([...keys][0]);
              setQuarterNumber(next);
              refill(year, next);
            }}
            disallowEmptySelection
            isRequired
            variant="bordered"
            classNames={selectClassNames}
          >
            {[1, 2, 3, 4].map((value) => <SelectItem key={String(value)}>{String(value)}</SelectItem>)}
          </Select>
          <NumberField
            label={LABELS.year}
            value={year}
            onChange={(value) => {
              setYear(value);
              refill(value, quarterNumber);
            }}
            min={2000}
            max={2100}
          />
        </div>
        <div className={fieldGridClass}>
          <DateField
            label={LABELS.startDate}
            value={dates.startDate}
            onChange={(startDate) => setDates((current) => ({ ...current, startDate }))}
          />
          <DateField
            label={LABELS.endDate}
            value={dates.endDate}
            onChange={(endDate) => setDates((current) => ({ ...current, endDate }))}
            error={invalidRange ? LABELS.endDateBeforeStart : undefined}
          />
        </div>
      </div>
      <div className={fieldGridClass}>
        <MoneyField label={LABELS.startingBalance} value={balance} onChange={setBalance} />
        {quarters.length > 0 && (
          <Select
            label={LABELS.copyMembersFrom}
            labelPlacement="outside"
            placeholder=" "
            selectedKeys={source ? [source] : []}
            onSelectionChange={(keys) => setSource(keys === 'all' ? '' : String([...keys][0] ?? ''))}
            isClearable
            onClear={() => setSource('')}
            variant="bordered"
            classNames={selectClassNames}
          >
            {quarters.map((quarter) => <SelectItem key={quarter.id}>{quarter.name}</SelectItem>)}
          </Select>
        )}
      </div>
    </FormPage>
  );
}
