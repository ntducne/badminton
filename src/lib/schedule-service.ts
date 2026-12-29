import { DEFAULT_GUEST_FEMALE_SURCHARGE, DEFAULT_GUEST_SURCHARGE } from './calculations';
import type { AuthSessionUser } from './auth';
import { writeAudit } from './audit';
import { getDb } from './db';
import { suggestedFee } from './quarter-maths';
import { clashes, isUncustomised, moveWeekday, planSessions, todayInVietnam, type SkipReason } from './schedule-dates';
import { assertQuarterOpen, ServiceError, touchQuarter, withTransaction } from './service';
import { buildCourts, buildSession, courtNames, nextSessionCode, withCalculation } from './session-builder';
import type { QuarterMember, SchedulePlan, Session, User, Venue } from './types';

export type ScheduleInput = {
  venueId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  numberOfCourts: number;
  courtNumbers: string;
  targetPlayers: number;
  estimatedHourlyPrice: number;
  isActive: boolean;
};

const scheduleNotFound = () => new ServiceError('Dữ liệu không hợp lệ', 404, 'SCHEDULE_NOT_FOUND');
const venueNotFound = () => new ServiceError('Dữ liệu không hợp lệ', 404, 'VENUE_NOT_FOUND');

export async function listSchedules(quarterId: string) {
  return (await getDb()).collection<SchedulePlan>('schedules')
    .find({ quarterId }, { projection: { _id: 0 } }).sort({ dayOfWeek: 1, startTime: 1 }).toArray();
}

export async function getSchedule(quarterId: string, id: string) {
  const schedule = await (await getDb()).collection<SchedulePlan>('schedules')
    .findOne({ id, quarterId }, { projection: { _id: 0 } });
  if (!schedule) throw scheduleNotFound();
  return schedule;
}

export async function createSchedule(
  quarterId: string, input: ScheduleInput, actor: AuthSessionUser, requestId: string
) {
  return withTransaction(async (db, mongoSession) => {
    assertQuarterOpen(await touchQuarter(db, mongoSession, quarterId));
    const venue = await db.collection<Venue>('venues').findOne({ id: input.venueId }, { session: mongoSession });
    if (!venue) throw venueNotFound();
    const schedule: SchedulePlan = {
      ...input, id: `sp-${crypto.randomUUID()}`, quarterId, venueName: venue.name,
    };
    await db.collection<SchedulePlan>('schedules').insertOne({ ...schedule }, { session: mongoSession });
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'SCHEDULE', entityId: schedule.id, action: 'CREATE', newData: schedule,
    });
    return schedule;
  });
}

export async function updateSchedule(
  quarterId: string, id: string, input: Partial<ScheduleInput>, actor: AuthSessionUser, requestId: string
) {
  return withTransaction(async (db, mongoSession) => {
    const quarter = await touchQuarter(db, mongoSession, quarterId);
    assertQuarterOpen(quarter);
    const schedules = db.collection<SchedulePlan>('schedules');
    const current = await schedules.findOne({ id, quarterId }, { session: mongoSession, projection: { _id: 0 } });
    if (!current) throw scheduleNotFound();
    const next: SchedulePlan = { ...current, ...input };
    if (next.endTime <= next.startTime) {
      throw new ServiceError('Giờ kết thúc phải sau giờ bắt đầu', 400);
    }
    if (input.venueId) {
      const venue = await db.collection<Venue>('venues').findOne({ id: input.venueId }, { session: mongoSession });
      if (!venue) throw venueNotFound();
      next.venueName = venue.name;
    }
    await schedules.replaceOne({ id }, next, { session: mongoSession });

    const updatedSessionIds: string[] = [];
    const skippedSessions: Array<{ sessionId: string; reason: SkipReason }> = [];
    if (next.isActive) {
      const sessions = db.collection<Session>('sessions');
      const today = todayInVietnam();
      const all = await sessions.find(
        { $or: [{ quarterId }, { sessionDate: { $gt: today } }] },
        { session: mongoSession, projection: { _id: 0 } }
      ).toArray();
      for (const session of all.filter((item) => item.schedulePlanId === id && isUncustomised(item, today))) {
        const moved = current.dayOfWeek !== next.dayOfWeek;
        const sessionDate = moved ? moveWeekday(session.sessionDate, next.dayOfWeek) : session.sessionDate;
        const reason: SkipReason | null = moved && (quarter.daysOff || []).includes(sessionDate) ? 'DAY_OFF'
          : sessionDate <= today || sessionDate < quarter.startDate || sessionDate > quarter.endDate ? 'PAST'
          : clashes(all.filter((item) => item.id !== session.id), {
            venueId: next.venueId, sessionDate, startTime: next.startTime, endTime: next.endTime,
          }) ? 'CLASH'
          : null;
        if (reason) {
          skippedSessions.push({ sessionId: session.id, reason });
          continue;
        }
        const version = (session.version || 0) + 1;
        const { session: updated } = withCalculation({
          ...session,
          sessionDate,
          scheduleDate: sessionDate,
          venueId: next.venueId,
          venueName: next.venueName,
          startTime: next.startTime,
          endTime: next.endTime,
          targetPlayers: next.targetPlayers,
          courts: buildCourts(
            session.id, courtNames(next.courtNumbers, next.numberOfCourts),
            next.startTime, next.endTime, next.estimatedHourlyPrice
          ),
          version,
          scheduleSyncedVersion: version,
          updatedAt: new Date().toISOString(),
        });
        await sessions.replaceOne({ id: session.id }, updated, { session: mongoSession });
        Object.assign(session, updated);
        updatedSessionIds.push(session.id);
      }
    }
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'SCHEDULE', entityId: id, action: 'UPDATE',
      oldData: current, newData: { schedule: next, updatedSessionIds },
    });
    return { schedule: next, updatedSessionIds, skippedSessions };
  }, ['sessions']);
}

export async function deleteSchedule(quarterId: string, id: string, actor: AuthSessionUser, requestId: string) {
  return withTransaction(async (db, mongoSession) => {
    assertQuarterOpen(await touchQuarter(db, mongoSession, quarterId));
    const schedules = db.collection<SchedulePlan>('schedules');
    const current = await schedules.findOne({ id, quarterId }, { session: mongoSession, projection: { _id: 0 } });
    if (!current) throw scheduleNotFound();
    const used = await db.collection('sessions').findOne({ schedulePlanId: id }, { session: mongoSession });
    if (used) await schedules.updateOne({ id }, { $set: { isActive: false } }, { session: mongoSession });
    else await schedules.deleteOne({ id }, { session: mongoSession });
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'SCHEDULE', entityId: id, action: used ? 'DEACTIVATE' : 'DELETE', oldData: current,
    });
    return { deleted: !used, deactivated: Boolean(used) };
  });
}

export async function generateSessions(
  quarterId: string, dryRun: boolean, actor: AuthSessionUser, requestId: string
) {
  return withTransaction(async (db, mongoSession) => {
    const quarter = await touchQuarter(db, mongoSession, quarterId);
    assertQuarterOpen(quarter);
    const sessions = db.collection<Session>('sessions');
    const schedules = await db.collection<SchedulePlan>('schedules')
      .find({ quarterId, isActive: true }, { session: mongoSession }).toArray();
    const existing = await sessions.find(
      { $or: [{ quarterId }, { sessionDate: { $gte: quarter.startDate, $lte: quarter.endDate } }] },
      { session: mongoSession }
    ).toArray();
    const members = await db.collection<QuarterMember>('quarter_members')
      .find({ quarterId, isActive: true }, { session: mongoSession }).toArray();
    const users = await db.collection<User>('users')
      .find({ id: { $in: members.map((member) => member.userId) } }, { session: mongoSession }).toArray();
    const genders = new Map(users.map((user) => [user.id, user.gender]));
    const { planned, skipped } = planSessions({
      startDate: quarter.startDate,
      endDate: quarter.endDate,
      daysOff: quarter.daysOff || [],
      today: todayInVietnam(),
      schedules,
      existing,
    });

    const codes = existing.filter((session) => session.quarterId === quarterId).map((session) => session.sessionCode);
    const built = planned.map(({ date, schedule }) => {
      const sessionCode = nextSessionCode(codes);
      codes.push(sessionCode);
      return buildSession({
        quarterId,
        venueId: schedule.venueId,
        venueName: schedule.venueName,
        sessionCode,
        sessionDate: date,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        targetPlayers: schedule.targetPlayers,
        guestSurcharge: quarter.defaultGuestSurcharge ?? DEFAULT_GUEST_SURCHARGE,
        guestFemaleSurcharge: quarter.defaultGuestFemaleSurcharge ?? DEFAULT_GUEST_FEMALE_SURCHARGE,
        hourlyRate: schedule.estimatedHourlyPrice,
        courtNames: courtNames(schedule.courtNumbers, schedule.numberOfCourts),
        members,
        genders,
        maleSurcharge: quarter.maleSurcharge,
        schedulePlanId: schedule.id,
      });
    });
    const totalCourtCost = built.reduce((sum, session) => sum + session.totalCourtFee, 0);
    if (!dryRun && built.length > 0) {
      await sessions.insertMany(built.map((session) => ({ ...session })), { session: mongoSession });
      await writeAudit(db, mongoSession, actor, requestId, {
        entityType: 'QUARTER', entityId: quarterId, action: 'GENERATE_SESSIONS',
        newData: { sessionIds: built.map((session) => session.id) },
      });
    }
    return {
      dryRun,
      dates: built.map((session) => ({
        sessionId: dryRun ? undefined : session.id,
        date: session.sessionDate,
        scheduleId: session.schedulePlanId,
        venueId: session.venueId,
        startTime: session.startTime,
        endTime: session.endTime,
        courtCost: session.totalCourtFee,
      })),
      skipped,
      totalCourtCost,
      memberCount: members.length,
      suggestedFeePerMember: suggestedFee(totalCourtCost, members.length, quarter.roundingUnit || 1000),
    };
  }, ['sessions']);
}
