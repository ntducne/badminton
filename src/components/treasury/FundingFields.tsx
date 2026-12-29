'use client';

import React from 'react';
import { Radio, RadioGroup, Select, SelectItem } from '@heroui/react';
import { controlSizeClass, fieldLabelClass, selectClassNames } from '@/components/styles';
import { LABELS } from '@/lib/labels';
import type { Funding } from './money-format';

export type Payer = { id: string; name: string };

const radioClassNames = {
  base: `${controlSizeClass} m-0 max-w-full p-0`,
  wrapper: 'border-muted',
  label: 'text-sm text-ink',
};

export function FundingFields({ users, value, onChange }: {
  users: Payer[];
  value: Funding;
  onChange: (value: Funding) => void;
}) {
  return (
    <>
      <RadioGroup
        label={LABELS.fundingSource}
        orientation="horizontal"
        value={value.isPaidFromTreasury ? 'FUND' : 'ADVANCE'}
        onValueChange={(next) => onChange({ ...value, isPaidFromTreasury: next === 'FUND' })}
        classNames={{ base: 'min-w-0', label: fieldLabelClass, wrapper: 'flex-wrap gap-x-4 gap-y-0' }}
      >
        <Radio value="FUND" classNames={radioClassNames}>{LABELS.fromFund}</Radio>
        <Radio value="ADVANCE" classNames={radioClassNames}>{LABELS.advancedCost}</Radio>
      </RadioGroup>
      {!value.isPaidFromTreasury && (
        <Select
          label={LABELS.advancer}
          labelPlacement="outside"
          placeholder=" "
          selectedKeys={value.payerUserId ? [value.payerUserId] : []}
          onSelectionChange={(keys) => {
            if (keys !== 'all') onChange({ ...value, payerUserId: String([...keys][0] ?? '') });
          }}
          disallowEmptySelection
          isRequired
          variant="bordered"
          classNames={selectClassNames}
        >
          {users.map((user) => <SelectItem key={user.id}>{user.name}</SelectItem>)}
        </Select>
      )}
    </>
  );
}
