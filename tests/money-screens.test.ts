import { describe, expect, test } from 'bun:test';
import {
  breakdownLines, canReverse, courtRentalBody, defaultQuarterId, entriesQuery, entrySubtitle, entryTypeName, expenseBody,
  fundingBadge, incomeBody, paymentsQuery, paymentStatusWord, reverseBody, sortSpend, treasuryQuery, vietnamDate,
} from '../src/components/treasury/money-format';
import { courtRentalSchema, generalExpenseSchema, treasuryActionSchema } from '../src/lib/api-validation';
import { ledgerTotals } from '../src/lib/ledger-filters';
import type { TreasuryEntry } from '../src/lib/types';

describe('status and type words', () => {
  test('names payment states by direction', () => {
    expect(paymentStatusWord('RECEIVABLE', 'PENDING')).toBe('Chưa đóng');
    expect(paymentStatusWord('RECEIVABLE', 'PAID')).toBe('Đã đóng');
    expect(paymentStatusWord('RECEIVABLE', 'REFUNDED')).toBe('Đã hoàn');
    expect(paymentStatusWord('PAYABLE', 'PENDING')).toBe('Chưa hoàn');
    expect(paymentStatusWord('PAYABLE', 'PARTIAL')).toBe('Còn thiếu');
    expect(paymentStatusWord('PAYABLE', 'PAID')).toBe('Đã hoàn');
  });

  test('names ledger types', () => {
    expect(entryTypeName('ADJUSTMENT', 'IN')).toBe('Thu khác');
    expect(entryTypeName('ADJUSTMENT', 'OUT')).toBe('Chi khác');
    expect(entryTypeName('REVERSAL', 'IN')).toBe('Hủy khoản');
  });

  test('lists breakdown lines largest first', () => {
    expect(breakdownLines({ QUARTER_FEE: 10, GUEST_PAYMENT: 30 }, 'IN').map((line) => line.label))
      .toEqual(['Khách đóng', 'Phí quý']);
    expect(breakdownLines(undefined, 'OUT')).toEqual([]);
  });

  test('dates use Vietnam time', () => {
    expect(vietnamDate('2026-12-31T18:00:00.000Z')).toBe('01/01/2027');
    expect(entrySubtitle({
      type: 'COURT_EXPENSE', direction: 'OUT', createdAt: '2027-01-05T01:00:00.000Z', createdByName: 'An',
    })).toBe('Tiền sân • 05/01/2027 • An');
  });
});

describe('records', () => {
  test('puts cancelled records last without reordering the rest', () => {
    const records = [
      { id: 'a', status: 'CANCELLED' as const },
      { id: 'b', status: 'ACTIVE' as const },
      { id: 'c', status: 'ACTIVE' as const },
    ];
    expect(sortSpend(records).map((record) => record.id)).toEqual(['b', 'c', 'a']);
  });

  test('describes the funding source', () => {
    expect(fundingBadge({ isPaidFromTreasury: true }, [])).toBe('Quỹ chi');
    expect(fundingBadge(
      { isPaidFromTreasury: false, payerName: 'An', paymentId: 'p' },
      [{ id: 'p', status: 'PARTIAL' }]
    )).toBe('Chi hộ: An • Còn thiếu');
    expect(fundingBadge({ isPaidFromTreasury: false, payerName: 'An', paymentId: 'x' }, [])).toBe('Chi hộ: An');
  });

  test('offers reversal only for unreversed adjustments', () => {
    expect(canReverse({ type: 'ADJUSTMENT', isReversed: false })).toBe(true);
    expect(canReverse({ type: 'ADJUSTMENT', isReversed: true })).toBe(false);
    expect(canReverse({ type: 'QUARTER_FEE', isReversed: false })).toBe(false);
  });

  test('prefers the active quarter, else the latest', () => {
    const quarters = [
      { id: 'q1', year: 2027, quarterNumber: 1, status: 'ACTIVE' as const },
      { id: 'q2', year: 2027, quarterNumber: 2, status: 'PLANNING' as const },
    ];
    expect(defaultQuarterId(quarters)).toBe('q1');
    expect(defaultQuarterId(quarters.map((quarter) => ({ ...quarter, status: 'CLOSED' as const })))).toBe('q2');
    expect(defaultQuarterId([])).toBe('');
  });
});

describe('request bodies', () => {
  test('court rent sends a payer only when advanced', () => {
    const input = {
      quarterId: 'q', venueId: 'v', periodStart: '2027-01-01', periodEnd: '2027-01-31', amount: 1000, notes: ' ',
    };
    const fromFund = courtRentalBody({ ...input, funding: { isPaidFromTreasury: true, payerUserId: 'u' } });
    expect(fromFund).not.toHaveProperty('payerUserId');
    expect(fromFund).not.toHaveProperty('payerName');
    const advanced = courtRentalBody({ ...input, funding: { isPaidFromTreasury: false, payerUserId: 'u' } });
    expect(advanced.payerUserId).toBe('u');
    expect(courtRentalSchema.safeParse(advanced).success).toBe(true);
  });

  test('expense and treasury bodies match the schemas', () => {
    const expense = expenseBody({
      quarterId: 'q', title: ' Lưới ', amount: 1000, notes: '',
      funding: { isPaidFromTreasury: true, payerUserId: '' },
    });
    expect(expense.title).toBe('Lưới');
    expect(generalExpenseSchema.safeParse(expense).success).toBe(true);
    expect(treasuryActionSchema.safeParse(incomeBody('q', 1000, 'a')).success).toBe(true);
    expect(treasuryActionSchema.safeParse(reverseBody('e', 'sai')).success).toBe(true);
  });

  test('builds the debts query', () => {
    expect(paymentsQuery('ALL')).toBe('/api/payments?active=true');
    expect(paymentsQuery('COLLECTED_FOR_FUND', 'PAYABLE'))
      .toBe('/api/payments?active=true&direction=PAYABLE&onBehalf=COLLECTED_FOR_FUND');
  });

  test('builds the ledger queries', () => {
    expect(treasuryQuery('')).toBe('/api/treasury');
    expect(treasuryQuery('q')).toBe('/api/treasury?quarterId=q');
    expect(entriesQuery('q')).toBe('/api/treasury/entries?quarterId=q');
    expect(entriesQuery('q', 'IN', 'PAID_FOR_OTHERS'))
      .toBe('/api/treasury/entries?quarterId=q&direction=IN&onBehalf=PAID_FOR_OTHERS');
  });
});

describe('ledger totals', () => {
  test('a cancelled entry lowers its own type instead of adding to the other side', () => {
    const entry = (id: string, direction: 'IN' | 'OUT', type: string, amount: number, reversesEntryId?: string) =>
      ({ id, direction, type, amount, reversesEntryId } as TreasuryEntry);
    expect(ledgerTotals([
      entry('fee', 'IN', 'QUARTER_FEE', 500),
      entry('rent', 'OUT', 'COURT_EXPENSE', 300),
      entry('wrong-rent', 'OUT', 'COURT_EXPENSE', 200),
      entry('undo-rent', 'IN', 'REVERSAL', 200, 'wrong-rent'),
      entry('gift', 'IN', 'ADJUSTMENT', 70),
      entry('undo-gift', 'OUT', 'REVERSAL', 70, 'gift'),
    ])).toEqual({
      incomeByType: { QUARTER_FEE: 500 }, expenseByType: { COURT_EXPENSE: 300 }, totalIncome: 500, totalExpense: 300,
    });
  });
});
