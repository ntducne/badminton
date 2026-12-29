import type { ClientSession, Db } from 'mongodb';
import { datesOnWeekday } from './schedule-dates';
import type { Quarter, QuarterMember, SchedulePlan, Session } from './types';

export function plannedSessionCount(
  quarter: Pick<Quarter, 'startDate' | 'endDate' | 'daysOff'>,
  schedules: Pick<SchedulePlan, 'dayOfWeek' | 'isActive'>[]
): number {
  if (!quarter.startDate || !quarter.endDate) return 0;
  const daysOff = new Set(quarter.daysOff || []);
  return schedules
    .filter((schedule) => schedule.isActive)
    .flatMap((schedule) => datesOnWeekday(quarter.startDate, quarter.endDate, schedule.dayOfWeek))
    .filter((date) => !daysOff.has(date)).length;
}

export function defaultPrepaid(quarterFee: number, plannedSessions: number): number | undefined {
  return plannedSessions > 0 ? Math.floor((quarterFee || 0) / plannedSessions) : undefined;
}

export async function withPrepaidDefaults(db: Db, session: Session, mongoSession?: ClientSession): Promise<Session> {
  if (session.isSettled) return session;
  const options = mongoSession ? { session: mongoSession } : {};
  const quarter = await db.collection<Quarter>('quarters').findOne({ id: session.quarterId }, options);
  if (!quarter) return session;
  const schedules = await db.collection<SchedulePlan>('schedules')
    .find({ quarterId: quarter.id, isActive: true }, options).toArray();
  const members = await db.collection<QuarterMember>('quarter_members')
    .find({ quarterId: quarter.id }, options).toArray();
  const planned = plannedSessionCount(quarter, schedules);
  const fees = new Map(members.map((member) => [member.userId, member.fixedCourtFee]));
  return {
    ...session,
    participants: session.participants.map((participant) => {
      const next = { ...participant };
      delete next.prepaidDefault;
      const fee = !participant.isGuest && participant.userId ? fees.get(participant.userId) : undefined;
      const prepaid = fee === undefined ? undefined : defaultPrepaid(fee, planned);
      if (prepaid !== undefined) next.prepaidDefault = prepaid;
      return next;
    }),
  };
}
