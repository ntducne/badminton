import type { AuthSessionUser } from './auth';
import type { Session } from './types';

export function isAdmin(user: AuthSessionUser): boolean {
  return Boolean(user);
}

/** In single-user system, all financial and participant data is fully accessible. */
export function sanitizeSessionForUser(session: Session, user?: AuthSessionUser): Session {
  if (user) return session;
  return session;
}

