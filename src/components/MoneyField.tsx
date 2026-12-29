'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';
import { Input } from '@heroui/react';
import { inputClassNames } from './styles';
import {
  digitsBeforeCaret, editMoneyInput, formatMoneyInput, isSeparator, moneyCaret, trimLeadingZeros,
} from '@/lib/money-input';

export function MoneyField({ label, value, onChange, placeholder = ' ', isRequired = true, isDisabled }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [caret, setCaret] = useState<{ digits: number } | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const digits = draft !== null && Number(draft) === Number(value) ? draft : value;

  useLayoutEffect(() => {
    const element = input.current;
    if (!caret || !element || document.activeElement !== element) return;
    const position = moneyCaret(element.value, caret.digits);
    element.setSelectionRange(position, position);
  }, [caret]);

  const change = (next: string) => {
    const edited = editMoneyInput(next, digits);
    setCaret({ digits: digitsBeforeCaret(next, input.current?.selectionStart ?? next.length, edited) });
    setDraft(edited);
    onChange(trimLeadingZeros(edited));
  };

  const skipSeparator = (event: React.KeyboardEvent) => {
    const element = input.current;
    if (!element || element.selectionStart === null || element.selectionStart !== element.selectionEnd) return;
    const position = element.selectionStart;
    if (event.key === 'Backspace' && isSeparator(element.value[position - 1])) {
      element.setSelectionRange(position - 1, position - 1);
    }
    if (event.key === 'Delete' && isSeparator(element.value[position])) {
      element.setSelectionRange(position + 1, position + 1);
    }
  };

  return (
    <Input
      ref={input}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      label={label}
      labelPlacement="outside"
      placeholder={placeholder}
      value={formatMoneyInput(digits)}
      onValueChange={change}
      onKeyDown={skipSeparator}
      onBlur={() => setDraft(null)}
      isRequired={isRequired}
      isDisabled={isDisabled}
      variant="bordered"
      endContent={(
        <span className="flex w-11 shrink-0 items-center justify-center self-stretch rounded-r-[7px] border-l border-line bg-subtle text-base font-semibold leading-none text-muted md:w-9">
          ₫
        </span>
      )}
      classNames={{
        ...inputClassNames,
        inputWrapper: `${inputClassNames.inputWrapper} py-0 pr-0`,
        innerWrapper: 'h-full self-stretch pb-0',
      }}
    />
  );
}
