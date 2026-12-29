import type { MemberReport, Payment, Role, Session, SessionParticipant, TreasuryEntry, User } from './types';

export type Actor = { id: string; role: Role };

export function normalizeRole(role: unknown): Role {
  return role === 'ADMIN' || role === 'OWNER' ? role : 'USER';
}

export function envAdminPhones(value = process.env.ADMIN_PHONE): string[] {
  return (value || '').split(',').map((phone) => phone.trim()).filter(Boolean);
}

export function isEnvAdmin(phone: string | undefined, phones = envAdminPhones()): boolean {
  return Boolean(phone && phones.includes(phone));
}

export function effectiveRole(user: { phone?: string; role?: unknown }, phones = envAdminPhones()): Role {
  return isEnvAdmin(user.phone, phones) ? 'ADMIN' : normalizeRole(user.role);
}

export function isTokenRevoked(issuedAt: number | undefined, passwordChangedAt: string | undefined): boolean {
  if (!passwordChangedAt) return false;
  return (issuedAt || 0) < Math.floor(new Date(passwordChangedAt).getTime() / 1000);
}

export function isManager(actor: Actor): boolean {
  return actor.role === 'ADMIN' || actor.role === 'OWNER';
}

export function canViewPersonal(actor: Actor, userId: string | undefined): boolean {
  return isManager(actor) || Boolean(userId && userId === actor.id);
}

export function canCreateUser(actor: Actor, role: Role): boolean {
  if (actor.role === 'ADMIN') return true;
  return actor.role === 'OWNER' && role === 'USER';
}

export function canEditUser(actor: Actor, target: Actor): boolean {
  if (actor.role === 'ADMIN') return true;
  if (actor.role !== 'OWNER') return false;
  return target.id === actor.id || normalizeRole(target.role) === 'USER';
}

export function canAssignRole(actor: Actor, target: Actor): boolean {
  return actor.role === 'ADMIN' && actor.id !== target.id;
}

export function canResetPassword(
  actor: Actor,
  target: Actor & { phone?: string },
  phones = envAdminPhones()
): boolean {
  if (actor.id === target.id) return false;
  if (actor.role === 'ADMIN') return true;
  return actor.role === 'OWNER' && effectiveRole(target, phones) === 'USER';
}

export function removesLastAdmin(
  target: { role: Role; isActive: boolean },
  next: { role: Role; isActive: boolean },
  otherActiveAdmins: number
): boolean {
  const isActiveAdmin = target.role === 'ADMIN' && target.isActive;
  const staysActiveAdmin = next.role === 'ADMIN' && next.isActive;
  return isActiveAdmin && !staysActiveAdmin && otherActiveAdmins === 0;
}

export function publicUser(user: User): Omit<User, 'password'> {
  const safe: User & { _id?: unknown } = { ...user, role: effectiveRole(user) };
  delete safe.password;
  delete safe.passwordChangedAt;
  delete safe._id;
  return safe;
}

function redactParticipant(participant: SessionParticipant): SessionParticipant {
  const safe: Partial<SessionParticipant> = {
    ...participant,
    totalAdvanced: 0,
    totalReimbursed: 0,
    totalPaid: 0,
    debtAmount: 0,
    netSettlement: 0,
  };
  delete safe.userPhone;
  delete safe.paymentId;
  delete safe.paymentStatus;
  return safe as SessionParticipant;
}

export function sanitizeSessionForUser(session: Session, actor?: Actor): Session {
  if (actor && isManager(actor)) return session;
  return {
    ...session,
    participants: session.participants.map((participant) => (
      actor && participant.userId === actor.id ? participant : redactParticipant(participant)
    )),
    advances: (session.advances || []).filter((advance) => advance.userId === actor?.id),
    ...(session.collections
      ? { collections: session.collections.filter((item) => item.collectedByUserId === actor?.id) }
      : {}),
  };
}

export function redactMemberReport(report: MemberReport, actor: Actor): MemberReport {
  if (canViewPersonal(actor, report.userId)) return report;
  const safe: MemberReport = {
    ...report,
    phone: '',
    fixedCourtFee: 0,
    paidCourtFee: 0,
    estimatedQuarterRefund: 0,
    actualQuarterObligation: 0,
    quarterBalance: 0,
    totalSessionDebt: null,
    totalAdvanced: null,
    netDebt: null,
  };
  delete safe.bankAccount;
  delete safe.bankName;
  delete safe.gender;
  return safe;
}

export function visiblePayments<T extends Payment>(payments: T[], actor: Actor): T[] {
  return payments.filter((payment) => canViewPersonal(actor, payment.payerId) || payment.paidById === actor.id);
}

export function visibleEntries(entries: TreasuryEntry[], ownPaymentIds: Set<string>, actor: Actor): TreasuryEntry[] {
  if (isManager(actor)) return entries;
  return entries.filter((entry) => entry.paymentId && ownPaymentIds.has(entry.paymentId));
}
