'use client';

import React from 'react';
import { Radio, RadioGroup } from '@heroui/react';
import { LABELS } from '@/lib/labels';
import type { Gender } from '@/lib/types';
import { fieldLabelClass } from './styles';

const radioClassNames = {
  base: 'm-0 min-h-11 min-w-11 px-1 md:min-h-9',
  wrapper: 'border-muted',
  label: 'text-sm text-ink',
};

export function GenderRadio({ value, onChange, label = LABELS.gender, isRequired, className }: {
  value: Gender | '';
  onChange: (value: Gender) => void;
  label?: string;
  isRequired?: boolean;
  className?: string;
}) {
  return (
    <RadioGroup
      label={label}
      orientation="horizontal"
      value={value}
      onValueChange={(next) => onChange(next as Gender)}
      isRequired={isRequired}
      className={className}
      classNames={{ label: fieldLabelClass, wrapper: 'gap-x-4 gap-y-0' }}
    >
      <Radio value="MALE" classNames={radioClassNames}>
        {LABELS.male}
      </Radio>
      <Radio value="FEMALE" classNames={radioClassNames}>
        {LABELS.female}
      </Radio>
    </RadioGroup>
  );
}
