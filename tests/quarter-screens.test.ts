import { describe, expect, test } from 'bun:test';
import {
  configBody, defaultNewQuarter, formatDayMonth, formatRange, formatSessionDate, groupSkipped, parseCourtNames,
  quarterBounds, scheduleCourtNames, scheduleTitle, scheduleUpdateMessage, sortSchedules, wholeNumber,
  type QuarterConfig,
} from '../src/components/quarters/quarter-format';
import { quarterConfigSchema } from '../src/lib/api-validation';

const config: QuarterConfig = {
  absenceDeadlineHours: 6,
  roundingUnit: 1000,
  cancellationFeePolicy: 'NONE',
  maleSurcharge: 10000,
  memberJoinPolicy: 'PRORATED_BY_SESSION',
  balanceCarryPolicy: 'SETTLE_NOW',
};

describe('date and weekday formatting', () => {
  test('formats dates and ranges', () => {
    expect(formatRange('2027-01-01', '2027-03-31')).toBe('01/01/2027 - 31/03/2027');
    expect(formatDayMonth('2027-01-05')).toBe('05/01');
    expect(formatSessionDate('2027-01-05')).toBe('Thứ 3, 05/01/2027');
    expect(formatSessionDate('2027-01-03')).toBe('Chủ nhật, 03/01/2027');
    expect(scheduleTitle({ dayOfWeek: 2, startTime: '18:00', endTime: '20:00' })).toBe('Thứ 3, 18:00 - 20:00');
  });

  test('sorts Monday to Sunday then by start time', () => {
    const sorted = sortSchedules([
      { dayOfWeek: 0, startTime: '08:00' },
      { dayOfWeek: 1, startTime: '20:00' },
      { dayOfWeek: 1, startTime: '18:00' },
    ]);
    expect(sorted.map((item) => `${item.dayOfWeek} ${item.startTime}`)).toEqual(['1 18:00', '1 20:00', '0 08:00']);
  });
});

describe('quarter defaults', () => {
  test('uses calendar bounds', () => {
    expect(quarterBounds(2028, 1)).toEqual({ startDate: '2028-01-01', endDate: '2028-03-31' });
    expect(quarterBounds(2027, 2)).toEqual({ startDate: '2027-04-01', endDate: '2027-06-30' });
  });

  test('follows the latest quarter, else the current one', () => {
    expect(defaultNewQuarter([{ year: 2026, quarterNumber: 2 }, { year: 2026, quarterNumber: 4 }]))
      .toEqual({ year: 2027, quarterNumber: 1 });
    expect(defaultNewQuarter([], '2026-12-28')).toEqual({ year: 2026, quarterNumber: 4 });
  });
});

describe('courts and numbers', () => {
  test('parses comma separated names', () => {
    expect(parseCourtNames(' Sân 1, ,Sân 2 ,')).toEqual(['Sân 1', 'Sân 2']);
  });

  test('prefills the names the backend would use', () => {
    expect(scheduleCourtNames({ courtNumbers: 'A', numberOfCourts: 2 })).toEqual(['A', 'Sân 2']);
  });

  test('accepts whole numbers within bounds only', () => {
    expect(wholeNumber('0')).toBe(0);
    expect(wholeNumber('1.5')).toBeNull();
    expect(wholeNumber('')).toBeNull();
    expect(wholeNumber('101', 1, 100)).toBeNull();
  });
});

describe('request and response helpers', () => {
  test('builds a body the config schema accepts', () => {
    const body = configBody({ version: 3 }, config);
    expect(body.version).toBe(3);
    expect(quarterConfigSchema.safeParse({ ...body, daysOff: ['2027-01-05'] }).success).toBe(true);
  });

  test('groups skipped dates by reason', () => {
    expect(groupSkipped([
      { date: '2027-01-12', reason: 'CLASH' },
      { date: '2027-01-05', reason: 'DAY_OFF' },
      { date: '2027-01-05', reason: 'DAY_OFF' },
    ])).toEqual([
      { reason: 'DAY_OFF', dates: ['2027-01-05'] },
      { reason: 'CLASH', dates: ['2027-01-12'] },
    ]);
  });

  test('joins the schedule update message', () => {
    expect(scheduleUpdateMessage(2, 1)).toBe('Đã cập nhật 2 buổi, 1 buổi giữ nguyên');
    expect(scheduleUpdateMessage(0, 1)).toBe('1 buổi giữ nguyên');
    expect(scheduleUpdateMessage(0, 0)).toBe('');
  });
});
