import { describe, test, expect } from 'bun:test';
import { digitsBeforeCaret, editMoneyInput, formatMoneyInput, moneyCaret, trimLeadingZeros } from '../src/lib/money-input';

describe('money input', () => {
  test('groups thousands', () => {
    expect(['', '0', '999', '1000', '150000', '1000000000'].map(formatMoneyInput))
      .toEqual(['', '0', '999', '1,000', '150,000', '1,000,000,000']);
    expect(formatMoneyInput('33333.5')).toBe('33333.5');
  });

  test('reads digits back', () => {
    expect(['150,000', '1,00', '0150', '12a', '-5', '', '05'].map((text) => editMoneyInput(text, '')))
      .toEqual(['150000', '100', '150', '12', '5', '', '5']);
    expect(editMoneyInput('05', '0')).toBe('5');
    expect(editMoneyInput('12,345,678,901', '1234567890')).toBe('1234567890');
  });

  test('keeps the zeros behind a first digit that is being replaced', () => {
    const deleted = editMoneyInput(',000,000', '1000000');
    expect(deleted).toBe('000000');
    expect(trimLeadingZeros(deleted)).toBe('0');
    expect(editMoneyInput('2000,000', deleted)).toBe('2000000');
  });

  test('keeps the caret beside the same digit', () => {
    expect(moneyCaret('15,000', digitsBeforeCaret('1,5000', 3, '15000'))).toBe(2);
    expect(moneyCaret('1,500', digitsBeforeCaret('1500', 4, '1500'))).toBe(5);
    expect(moneyCaret('150', digitsBeforeCaret('0150', 4, '150'))).toBe(3);
    expect(moneyCaret('1,000', 0)).toBe(0);
  });
});
