'use client';

import React from 'react';
import { Checkbox, Input, Select, SelectItem } from '@heroui/react';
import { LABELS } from '@/lib/labels';
import { fieldLabelClass, inputClassNames, selectClassNames } from '@/components/styles';
import type { SessionParticipant } from '@/lib/types';
import { everyoneSelected, toggleEveryone, togglePerson } from './costs';

export { selectClassNames } from '@/components/styles';

export const fieldGridClass = 'grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2';

export function TextField({ label, value, onChange, maxLength = 160, isRequired = true, type, error, isDisabled }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  isRequired?: boolean;
  type?: string;
  error?: string;
  isDisabled?: boolean;
}) {
  return (
    <Input
      type={type}
      isDisabled={isDisabled}
      isInvalid={error ? true : undefined}
      errorMessage={error}
      label={label}
      labelPlacement="outside"
      placeholder=" "
      value={value}
      onValueChange={onChange}
      maxLength={maxLength}
      isRequired={isRequired}
      variant="bordered"
      classNames={inputClassNames}
    />
  );
}

export function NumberField({ label, value, onChange, min = 0, max, step = '1', description, isDisabled }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  step?: string;
  description?: string;
  isDisabled?: boolean;
}) {
  return (
    <Input
      type="number"
      isDisabled={isDisabled}
      inputMode={step === '1' ? 'numeric' : 'decimal'}
      label={label}
      labelPlacement="outside"
      placeholder=" "
      value={value}
      onValueChange={onChange}
      min={min}
      max={max}
      step={step}
      description={description}
      isRequired
      variant="bordered"
      classNames={inputClassNames}
    />
  );
}

export function PayerSelect({ participants, value, onChange, isRequired }: {
  participants: SessionParticipant[];
  value: string;
  onChange: (value: string) => void;
  isRequired?: boolean;
}) {
  return (
    <Select
      label={LABELS.advancer}
      labelPlacement="outside"
      placeholder=" "
      selectedKeys={value ? [value] : []}
      onSelectionChange={(keys) => onChange(keys === 'all' ? '' : String([...keys][0] ?? ''))}
      isRequired={isRequired}
      disallowEmptySelection={isRequired}
      isClearable={!isRequired}
      onClear={() => onChange('')}
      variant="bordered"
      classNames={selectClassNames}
    >
      {participants.map((participant) => <SelectItem key={participant.id}>{participant.userName}</SelectItem>)}
    </Select>
  );
}

const checkboxClassNames = {
  base: 'm-0 p-1 max-w-full w-full min-h-11 md:min-h-9 items-center',
  wrapper: 'before:border-muted',
  label: 'text-sm text-ink break-words min-w-0',
};

export function UsedByField({ people, selected, onChange }: {
  people: SessionParticipant[];
  selected: string[];
  onChange: (selected: string[]) => void;
}) {
  const ids = people.map((person) => person.id);
  return (
    <fieldset className="min-w-0">
      <legend className={`${fieldLabelClass} mb-1`}>{LABELS.usedBy}</legend>
      <Checkbox
        isSelected={everyoneSelected(ids, selected)}
        onValueChange={(checked) => onChange(toggleEveryone(ids, checked))}
        classNames={checkboxClassNames}
      >
        {LABELS.all}
      </Checkbox>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
        {people.map((person) => (
          <Checkbox
            key={person.id}
            isSelected={selected.includes(person.id)}
            onValueChange={(checked) => onChange(togglePerson(selected, person.id, checked))}
            classNames={checkboxClassNames}
          >
            {person.userName}
          </Checkbox>
        ))}
      </div>
    </fieldset>
  );
}
