import { describe, expect, test } from 'bun:test';
import { formatMoney, formatMoneyShort, formatMoneyThousand } from '../src/lib/calculations';

describe('formatMoneyThousand', () => {
  test('keeps one decimal', () => {
    expect(formatMoneyThousand(59_500)).toBe('59.5');
    expect(formatMoneyThousand(143_500)).toBe('143.5');
  });

  test('drops an empty decimal', () => {
    expect(formatMoneyThousand(77_000)).toBe('77');
    expect(formatMoneyThousand(0)).toBe('0');
  });
});

describe('money text', () => {
  test('groups thousands with commas', () => {
    expect([0, 150_000, 3_900_000, -5_000].map(formatMoney))
      .toEqual(['0\u00a0₫', '150,000\u00a0₫', '3,900,000\u00a0₫', '-5,000\u00a0₫']);
  });

  test('uses a dot for decimals in short amounts', () => {
    expect([3_900_000, 1_250_000, 56_000, 0].map(formatMoneyShort)).toEqual(['3.9 tr', '1.25 tr', '56k', '0']);
  });
});
