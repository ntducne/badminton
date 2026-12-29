'use client';

import React from 'react';
import { Select, SelectItem } from '@heroui/react';
import { selectClassNames } from '@/components/styles';
import { LABELS } from '@/lib/labels';
import type { Quarter } from '@/lib/types';

export function QuarterSelect({ quarters, value, onChange }: {
  quarters: Quarter[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="w-full min-w-0 sm:w-44">
      <Select
        aria-label={LABELS.quarter}
        placeholder=" "
        selectedKeys={value ? [value] : []}
        onSelectionChange={(keys) => {
          if (keys !== 'all') onChange(String([...keys][0] ?? ''));
        }}
        disallowEmptySelection
        isRequired
        variant="bordered"
        classNames={selectClassNames}
      >
        {quarters.map((quarter) => <SelectItem key={quarter.id}>{quarter.name}</SelectItem>)}
      </Select>
    </div>
  );
}
