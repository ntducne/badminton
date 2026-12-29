'use client';

import React from 'react';
import { Input } from '@heroui/react';
import { Search } from 'lucide-react';
import { iconSize, inputClassNames } from './styles';

export function SearchInput({ placeholder, value, onChange }: {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Input
      size="sm"
      placeholder={placeholder}
      aria-label={placeholder}
      value={value}
      onValueChange={onChange}
      isClearable
      variant="bordered"
      startContent={<Search size={iconSize} className="text-muted shrink-0" />}
      className="w-full min-w-0 sm:w-48 min-[1400px]:w-56"
      classNames={{
        ...inputClassNames,
        clearButton: 'end-0 m-0 grid h-11 w-11 place-items-center rounded-lg p-0 text-muted md:h-9 md:w-9',
      }}
    />
  );
}
