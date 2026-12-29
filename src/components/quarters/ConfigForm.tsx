'use client';

import React, { useState } from 'react';
import { FormPage } from '@/components/FormPage';
import { Select, SelectItem } from '@heroui/react';
import { MoneyField } from '@/components/MoneyField';
import { fieldGridClass, NumberField } from '@/components/session-costs/fields';
import { selectClassNames } from '@/components/styles';
import { LABELS } from '@/lib/labels';
import type { Quarter } from '@/lib/types';
import { requestJson, useSubmit } from './api';
import { DateField } from './fields';
import { configBody, MAX_MONEY, wholeNumber, type QuarterConfig } from './quarter-format';

export const CANCELLATION_LABELS = {
  NONE: LABELS.cancellationNone,
  ACTUAL_COST: LABELS.cancellationActual,
};

export const CARRY_LABELS = {
  SETTLE_NOW: LABELS.balanceSettleNow,
  CARRY_FORWARD: LABELS.balanceCarryForward,
};

const STARTING_BALANCE = { key: 'startingBalance', label: LABELS.startingBalance, min: 0, max: MAX_MONEY, isMoney: true } as const;

const SESSION_FIELDS = [
  { key: 'absenceDeadlineHours', label: LABELS.absenceDeadline, min: 0, max: 168, isMoney: false },
  { key: 'defaultTargetPlayers', label: LABELS.targetPlayers, min: 1, max: 100, isMoney: false },
] as const;

const FEE_FIELDS = [
  { key: 'maleSurcharge', label: LABELS.maleSurcharge, min: 0, max: MAX_MONEY, isMoney: true },
  { key: 'defaultGuestSurcharge', label: LABELS.guestMaleSurcharge, min: 0, max: MAX_MONEY, isMoney: true },
  { key: 'defaultGuestFemaleSurcharge', label: LABELS.guestFemaleSurcharge, min: 0, max: MAX_MONEY, isMoney: true },
  { key: 'roundingUnit', label: LABELS.roundingUnit, min: 1, max: 100_000, isMoney: true },
] as const;

const NUMBER_FIELDS = [STARTING_BALANCE, ...SESSION_FIELDS, ...FEE_FIELDS];
type NumberKey = (typeof NUMBER_FIELDS)[number]['key'];

function PolicySelect<T extends string>({ label, options, value, onChange }: {
  label: string;
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <Select
      label={label}
      labelPlacement="outside"
      selectedKeys={[value]}
      onSelectionChange={(keys) => {
        if (keys !== 'all') onChange(String([...keys][0]) as T);
      }}
      disallowEmptySelection
      isRequired
      variant="bordered"
      classNames={selectClassNames}
    >
      {(Object.keys(options) as T[]).map((key) => <SelectItem key={key}>{options[key]}</SelectItem>)}
    </Select>
  );
}

export function ConfigForm({ quarter, config, onClose, reload }: {
  quarter: Quarter;
  config: QuarterConfig;
  onClose: () => void;
  reload: () => Promise<void>;
}) {
  const [startDate, setStartDate] = useState(quarter.startDate);
  const [endDate, setEndDate] = useState(quarter.endDate);
  const [numbers, setNumbers] = useState<Record<NumberKey, string>>(() => {
    const body = configBody(quarter, config);
    return {
      startingBalance: String(quarter.startingBalance ?? 0),
      absenceDeadlineHours: String(body.absenceDeadlineHours),
      defaultTargetPlayers: String(body.defaultTargetPlayers),
      maleSurcharge: String(body.maleSurcharge),
      defaultGuestSurcharge: String(body.defaultGuestSurcharge),
      defaultGuestFemaleSurcharge: String(body.defaultGuestFemaleSurcharge),
      roundingUnit: String(body.roundingUnit),
    };
  });
  const [cancellationFeePolicy, setCancellationFeePolicy] = useState(config.cancellationFeePolicy);
  const [balanceCarryPolicy, setBalanceCarryPolicy] = useState(config.balanceCarryPolicy);
  const { saving, error, submit } = useSubmit(reload);

  const invalidRange = Boolean(startDate && endDate && endDate < startDate);
  const valid = NUMBER_FIELDS.every((field) => wholeNumber(numbers[field.key], field.min, field.max) !== null);

  const save = () => submit(async () => {
    await requestJson(`/api/quarters/${quarter.id}`, 'PUT', {
      ...configBody(quarter, config),
      ...Object.fromEntries(NUMBER_FIELDS.map((field) => [field.key, Number(numbers[field.key])])),
      startDate,
      endDate,
      cancellationFeePolicy,
      balanceCarryPolicy,
    });
    onClose();
  });

  const renderNumber = (field: (typeof NUMBER_FIELDS)[number]) => {
    const props = {
      label: field.label,
      value: numbers[field.key],
      onChange: (value: string) => setNumbers((current) => ({ ...current, [field.key]: value })),
    };
    return field.isMoney
      ? <MoneyField key={field.key} {...props} />
      : <NumberField key={field.key} {...props} min={field.min} max={field.max} />;
  };

  return (
    <FormPage
      title={LABELS.config}
      error={error}
      saving={saving}
      canSave={valid && Boolean(startDate && endDate) && !invalidRange}
      onClose={onClose}
      onSave={save}
    >
      <div className={`${fieldGridClass} lg:grid-cols-3`}>
        <DateField label={LABELS.startDate} value={startDate} onChange={setStartDate} />
        <DateField
          label={LABELS.endDate}
          value={endDate}
          onChange={setEndDate}
          error={invalidRange ? LABELS.endDateBeforeStart : undefined}
        />
        {renderNumber(STARTING_BALANCE)}
      </div>
      <div className={`${fieldGridClass} xl:grid-cols-4`}>
        {SESSION_FIELDS.map(renderNumber)}
        <PolicySelect
          label={LABELS.cancellationFee}
          options={CANCELLATION_LABELS}
          value={cancellationFeePolicy}
          onChange={setCancellationFeePolicy}
        />
        <PolicySelect
          label={LABELS.balanceCarry}
          options={CARRY_LABELS}
          value={balanceCarryPolicy}
          onChange={setBalanceCarryPolicy}
        />
      </div>
      <div className={`${fieldGridClass} xl:grid-cols-4`}>
        {FEE_FIELDS.map(renderNumber)}
      </div>
    </FormPage>
  );
}
