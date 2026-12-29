import { isManager, type Actor } from './policy';

export { sanitizeSessionForUser } from './policy';

export function isAdmin(user: Actor): boolean {
  return isManager(user);
}
