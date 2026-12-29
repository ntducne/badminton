import { todayInVietnam } from './schedule-dates';
import type { Session, SessionStatus } from './types';
import type { Filter } from 'mongodb';

const transitions: Record<SessionStatus, readonly SessionStatus[]> = {
  DRAFT: ['OPEN', 'CANCELLED'],
  OPEN: ['LOCKED', 'SETTLED', 'CANCELLED'],
  LOCKED: ['OPEN', 'SETTLED', 'CANCELLED'],
  SETTLED: ['REOPENED'],
  REOPENED: ['OPEN', 'LOCKED', 'SETTLED', 'CANCELLED'],
  CANCELLED: [],
};

export function canTransitionSession(from: SessionStatus, to: SessionStatus): boolean {
  return transitions[from].includes(to);
}

export function isSessionMutable(session: Pick<Session, 'status' | 'isSettled'>): boolean {
  return !session.isSettled && (session.status === 'OPEN' || session.status === 'REOPENED');
}

export function isSessionFinanciallyLocked(session: Pick<Session, 'status' | 'isSettled'>): boolean {
  return session.isSettled || session.status === 'SETTLED' || session.status === 'LOCKED';
}

export function hasTakenPlace(
  session: Pick<Session, 'status' | 'isSettled' | 'sessionDate' | 'endTime'>,
  now = new Date()
): boolean {
  if (session.status === 'CANCELLED') return false;
  if (session.isSettled || session.status === 'SETTLED') return true;
  const today = todayInVietnam(now);
  if (session.sessionDate !== today) return session.sessionDate < today;
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(now);
  return session.endTime <= time;
}

export function sessionVersionFilter(session: Session): Filter<Session> {
  return session.version === undefined
    ? { id: session.id, version: { $exists: false } }
    : { id: session.id, version: session.version };
}

export function isQuarterFrozen(quarter: { status: string }): boolean {
  return quarter.status === 'SETTLED' || quarter.status === 'CLOSED';
}
