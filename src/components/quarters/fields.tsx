'use client';

import React, { type ComponentProps } from 'react';
import { Button, DatePicker, Textarea, TimeInput } from '@heroui/react';
import { parseDate, Time } from '@internationalized/date';
import { Pencil, Trash2 } from 'lucide-react';
import { LABELS } from '@/lib/labels';
import { dateClassNames, iconButtonClass, iconSize, popoverClass, quietIconButtonClass, textareaClassNames } from '@/components/styles';

type PickerDate = ComponentProps<typeof DatePicker>['value'];
type PickerLimit = ComponentProps<typeof DatePicker>['minValue'];

const toDate = (value: string) => (value ? parseDate(value) as unknown as PickerDate : null);

export { flatButtonClass, primaryButtonClass } from '@/components/styles';

export function DateField({ label, value, onChange, min, max, error }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  error?: string;
}) {
  return (
    <DatePicker
      label={label}
      labelPlacement="outside"
      value={toDate(value)}
      onChange={(next: { toString(): string } | null) => onChange(next ? next.toString() : '')}
      minValue={min ? toDate(min) as unknown as PickerLimit : undefined}
      maxValue={max ? toDate(max) as unknown as PickerLimit : undefined}
      isInvalid={error ? true : undefined}
      errorMessage={error}
      granularity="day"
      isRequired
      variant="bordered"
      radius="md"
      selectorButtonProps={{ className: `${quietIconButtonClass} -mr-3` }}
      classNames={{ ...dateClassNames, popoverContent: popoverClass }}
    />
  );
}

export function TimeField({ label, value, onChange, error }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const [hour, minute] = value.split(':').map(Number);
  return (
    <TimeInput
      label={label}
      labelPlacement="outside"
      value={value ? new Time(hour, minute) : null}
      onChange={(next) => onChange(next
        ? `${String(next.hour).padStart(2, '0')}:${String(next.minute).padStart(2, '0')}`
        : '')}
      isInvalid={error ? true : undefined}
      errorMessage={error}
      hourCycle={24}
      granularity="minute"
      isRequired
      variant="bordered"
      radius="md"
      classNames={dateClassNames}
    />
  );
}

export function RowActions({ onEdit, onDelete, isDisabled }: {
  onEdit?: () => void;
  onDelete: () => void;
  isDisabled?: boolean;
}) {
  return (
    <>
      {onEdit && (
        <Button
          isIconOnly
          variant="light"
          onPress={onEdit}
          isDisabled={isDisabled}
          aria-label={LABELS.edit}
          className={quietIconButtonClass}
        >
          <Pencil size={iconSize} />
        </Button>
      )}
      <Button
        isIconOnly
        variant="flat"
        onPress={onDelete}
        isDisabled={isDisabled}
        aria-label={LABELS.remove}
        className={`${iconButtonClass} bg-danger-soft text-danger`}
      >
        <Trash2 size={iconSize} />
      </Button>
    </>
  );
}

export function NotesField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <Textarea
      label={LABELS.notes}
      labelPlacement="outside"
      placeholder=" "
      value={value}
      onValueChange={onChange}
      maxLength={1000}
      minRows={2}
      variant="bordered"
      classNames={textareaClassNames}
    />
  );
}
