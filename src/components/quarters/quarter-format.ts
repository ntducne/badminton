import type { Tone } from '../ui';
import { DEFAULT_GUEST_FEMALE_SURCHARGE, DEFAULT_GUEST_SURCHARGE } from '../../lib/calculations';
import { LABELS } from '../../lib/labels';
import { todayInVietnam, weekdayOf, type SkipReason } from '../../lib/schedule-dates';
import { courtNames } from '../../lib/session-builder';
import type { Quarter, QuarterStatus, SchedulePlan } from '../../lib/types';

export const MAX_MONEY = 1_000_000_000;
export const MAX_COURTS = 20;
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const QUARTER_STATUS: Record<QuarterStatus, { label: string; tone: Tone }> = {
  PLANNING: { label: LABELS.quarterPlanning, tone: 'warning' },
  ACTIVE: { label: LABELS.quarterActive, tone: 'success' },
  SETTLED: { label: LABELS.quarterSettled, tone: 'accent' },
  CLOSED: { label: LABELS.quarterClosed, tone: 'neutral' },
};

export const SKIP_LABELS: Record<SkipReason, string> = {
  DAY_OFF: LABELS.skipDayOff,
  PAST: LABELS.skipPast,
  ALREADY_GENERATED: LABELS.skipGenerated,
  CLASH: LABELS.skipClash,
};

export type QuarterConfig = {
  absenceDeadlineHours: number;
  defaultGuestSurcharge?: number;
  defaultGuestFemaleSurcharge?: number;
  defaultTargetPlayers?: number;
  roundingUnit: number;
  cancellationFeePolicy: 'NONE' | 'ACTUAL_COST';
  maleSurcharge: number;
  memberJoinPolicy: 'PRORATED_BY_SESSION';
  balanceCarryPolicy: 'SETTLE_NOW' | 'CARRY_FORWARD';
};

export function formatDate(date: string): string {
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
}

export function formatDayMonth(date: string): string {
  return formatDate(date).slice(0, 5);
}

export function formatRange(start: string, end: string): string {
  return `${formatDate(start)} - ${formatDate(end)}`;
}

export function formatSessionDate(date: string): string {
  return `${LABELS.weekdays[weekdayOf(date)]}, ${formatDate(date)}`;
}

export function scheduleTitle(schedule: Pick<SchedulePlan, 'dayOfWeek' | 'startTime' | 'endTime'>): string {
  return `${LABELS.weekdays[schedule.dayOfWeek]}, ${schedule.startTime} - ${schedule.endTime}`;
}

export function scheduleCourtNames(schedule: Pick<SchedulePlan, 'courtNumbers' | 'numberOfCourts'>): string[] {
  return courtNames(schedule.courtNumbers, schedule.numberOfCourts);
}

export function sortSchedules<T extends Pick<SchedulePlan, 'dayOfWeek' | 'startTime'>>(schedules: T[]): T[] {
  return [...schedules].sort((a, b) => WEEKDAY_ORDER.indexOf(a.dayOfWeek) - WEEKDAY_ORDER.indexOf(b.dayOfWeek)
    || a.startTime.localeCompare(b.startTime));
}

export function parseCourtNames(value: string): string[] {
  return courtNames(value);
}

export function wholeNumber(value: string, min = 0, max = MAX_MONEY): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const number = Number(value);
  return number >= min && number <= max ? number : null;
}

export function quarterBounds(year: number, quarterNumber: number) {
  const month = (value: number) => String(value).padStart(2, '0');
  const lastDay = new Date(Date.UTC(year, quarterNumber * 3, 0)).getUTCDate();
  return {
    startDate: `${year}-${month((quarterNumber - 1) * 3 + 1)}-01`,
    endDate: `${year}-${month(quarterNumber * 3)}-${lastDay}`,
  };
}

export function defaultNewQuarter(
  quarters: Pick<Quarter, 'year' | 'quarterNumber'>[],
  today = todayInVietnam()
): { year: number; quarterNumber: number } {
  const latest = [...quarters].sort((a, b) => b.year - a.year || b.quarterNumber - a.quarterNumber)[0];
  if (!latest) {
    return { year: Number(today.slice(0, 4)), quarterNumber: Math.ceil(Number(today.slice(5, 7)) / 3) };
  }
  return latest.quarterNumber === 4
    ? { year: latest.year + 1, quarterNumber: 1 }
    : { year: latest.year, quarterNumber: latest.quarterNumber + 1 };
}

export function groupSkipped(skipped: Array<{ date: string; reason: SkipReason }>) {
  return (Object.keys(SKIP_LABELS) as SkipReason[])
    .map((reason) => ({
      reason,
      dates: [...new Set(skipped.filter((item) => item.reason === reason).map((item) => item.date))].sort(),
    }))
    .filter((group) => group.dates.length > 0);
}

export function scheduleUpdateMessage(updated: number, kept: number): string {
  return [
    updated > 0 ? LABELS.sessionsUpdated(updated) : '',
    kept > 0 ? LABELS.sessionsKept(kept) : '',
  ].filter(Boolean).join(', ');
}

export function configBody(quarter: Pick<Quarter, 'version'>, config: QuarterConfig) {
  return {
    version: quarter.version || 0,
    absenceDeadlineHours: config.absenceDeadlineHours,
    defaultGuestSurcharge: config.defaultGuestSurcharge ?? DEFAULT_GUEST_SURCHARGE,
    defaultGuestFemaleSurcharge: config.defaultGuestFemaleSurcharge ?? DEFAULT_GUEST_FEMALE_SURCHARGE,
    defaultTargetPlayers: config.defaultTargetPlayers ?? 8,
    roundingUnit: config.roundingUnit,
    cancellationFeePolicy: config.cancellationFeePolicy,
    maleSurcharge: config.maleSurcharge,
    memberJoinPolicy: config.memberJoinPolicy,
    balanceCarryPolicy: config.balanceCarryPolicy,
  };
}
