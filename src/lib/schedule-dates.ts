import type { SchedulePlan, Session } from './types';

export type SkipReason = 'DAY_OFF' | 'PAST' | 'ALREADY_GENERATED' | 'CLASH';

type ExistingSession = Pick<Session, 'venueId' | 'sessionDate' | 'startTime' | 'endTime' | 'status' | 'schedulePlanId' | 'scheduleDate'>;

export function todayInVietnam(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(now);
}

export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function weekdayOf(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function moveWeekday(date: string, dayOfWeek: number): string {
  const mondayBased = (day: number) => (day + 6) % 7;
  return addDays(date, mondayBased(dayOfWeek) - mondayBased(weekdayOf(date)));
}

export function datesOnWeekday(startDate: string, endDate: string, dayOfWeek: number): string[] {
  const dates: string[] = [];
  let date = addDays(startDate, (dayOfWeek - weekdayOf(startDate) + 7) % 7);
  while (date <= endDate) {
    dates.push(date);
    date = addDays(date, 7);
  }
  return dates;
}

export function clashes(
  existing: Pick<ExistingSession, 'venueId' | 'sessionDate' | 'startTime' | 'endTime' | 'status'>[],
  slot: { venueId: string; sessionDate: string; startTime: string; endTime: string }
): boolean {
  return existing.some((session) => session.status !== 'CANCELLED'
    && session.venueId === slot.venueId
    && session.sessionDate === slot.sessionDate
    && session.startTime < slot.endTime
    && session.endTime > slot.startTime);
}

export function planSessions(input: {
  startDate: string;
  endDate: string;
  daysOff: string[];
  today: string;
  schedules: SchedulePlan[];
  existing: ExistingSession[];
}) {
  const planned: Array<{ date: string; schedule: SchedulePlan }> = [];
  const skipped: Array<{ date: string; scheduleId: string; reason: SkipReason }> = [];
  const occupied: Parameters<typeof clashes>[0] = [...input.existing];
  const slots = input.schedules
    .filter((schedule) => schedule.isActive)
    .flatMap((schedule) => datesOnWeekday(input.startDate, input.endDate, schedule.dayOfWeek)
      .map((date) => ({ date, schedule })))
    .sort((a, b) => a.date.localeCompare(b.date) || a.schedule.startTime.localeCompare(b.schedule.startTime));

  for (const { date, schedule } of slots) {
    const slot = { venueId: schedule.venueId, sessionDate: date, startTime: schedule.startTime, endTime: schedule.endTime };
    const generated = input.existing.some((session) => session.schedulePlanId === schedule.id
      && (session.scheduleDate || session.sessionDate) === date);
    const reason: SkipReason | null = input.daysOff.includes(date) ? 'DAY_OFF'
      : date < input.today ? 'PAST'
      : generated ? 'ALREADY_GENERATED'
      : clashes(occupied, slot) ? 'CLASH'
      : null;
    if (reason) {
      skipped.push({ date, scheduleId: schedule.id, reason });
      continue;
    }
    planned.push({ date, schedule });
    occupied.push({ ...slot, status: 'OPEN' });
  }
  return { planned, skipped };
}

export function isUncustomised(
  session: Pick<Session, 'status' | 'isSettled' | 'version' | 'scheduleSyncedVersion' | 'sessionDate'>,
  today: string
): boolean {
  return session.status === 'OPEN'
    && !session.isSettled
    && session.sessionDate > today
    && session.scheduleSyncedVersion !== undefined
    && (session.version || 0) === session.scheduleSyncedVersion;
}
