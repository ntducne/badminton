import type { ClientSession, Db } from 'mongodb';
import { withPrepaidDefaults } from './prepaid';
import { todayInVietnam } from './schedule-dates';
import { newParticipant, withCalculation } from './session-builder';
import { removePerson } from './session-inputs';
import type { Gender, QuarterMember, Session } from './types';

const EDITABLE = ['DRAFT', 'OPEN', 'REOPENED'] as const;

export function withMember(session: Session, member: QuarterMember, gender?: Gender): Session | null {
  if (session.participants.some((item) => item.userId === member.userId)) return null;
  return {
    ...session,
    participants: [...session.participants, newParticipant(session.id, {
      userId: member.userId,
      userName: member.userName,
      userPhone: member.userPhone,
      ...(gender ? { gender } : {}),
    })],
  };
}

export function withoutMember(session: Session, userId: string): Session | null {
  const current = session.participants.find((item) => item.userId === userId && !item.isGuest);
  if (!current) return null;
  const hasMoney = (current.totalPaid || 0) !== (current.totalReimbursed || 0)
    || (current.totalAdvanced || 0) > 0
    || (session.collections || []).some(
      (item) => item.fromParticipantId === current.id || item.collectedByUserId === userId
    );
  if (hasMoney) return null;
  return removePerson(session, current.id);
}

export function withGender(session: Session, userId: string, gender: Gender): Session | null {
  if (!session.participants.some((item) => item.userId === userId && item.gender !== gender)) return null;
  return {
    ...session,
    participants: session.participants.map((item) => (item.userId === userId ? { ...item, gender } : item)),
  };
}

export async function updateOpenSessions(
  db: Db,
  mongoSession: ClientSession,
  filter: { quarterId?: string; userId?: string; upcomingOnly?: boolean },
  change: (session: Session) => Session | null
): Promise<string[]> {
  const sessions = db.collection<Session>('sessions');
  const open = await sessions.find({
    status: { $in: [...EDITABLE] },
    isSettled: { $ne: true },
    ...(filter.quarterId ? { quarterId: filter.quarterId } : {}),
    ...(filter.userId ? { 'participants.userId': filter.userId } : {}),
    ...(filter.upcomingOnly ? { sessionDate: { $gte: todayInVietnam() } } : {}),
  }, { session: mongoSession, projection: { _id: 0 } }).toArray();
  const changed: string[] = [];
  for (const session of open) {
    const next = change(session);
    if (!next) continue;
    const version = (session.version || 0) + 1;
    const inStep = session.scheduleSyncedVersion !== undefined
      && session.scheduleSyncedVersion === (session.version || 0);
    const { session: saved } = withCalculation(await withPrepaidDefaults(db, next, mongoSession));
    await sessions.replaceOne({ id: session.id }, {
      ...saved,
      version,
      ...(inStep ? { scheduleSyncedVersion: version } : {}),
      updatedAt: new Date().toISOString(),
    }, { session: mongoSession });
    changed.push(session.id);
  }
  return changed;
}
