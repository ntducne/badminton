import { describe, test, expect } from 'bun:test';
import {
  canAssignRole, canCreateUser, canEditUser, canResetPassword, effectiveRole, envAdminPhones, isManager, normalizeRole,
  redactMemberReport, removesLastAdmin, sanitizeSessionForUser, visiblePayments,
} from '../src/lib/policy';
import type { MemberReport, Payment, Role, Session } from '../src/lib/types';

const actor = (role: Role, id = role.toLowerCase()) => ({ id, role });
const roles: Role[] = ['ADMIN', 'OWNER', 'USER'];

describe('access control', () => {
  test('legacy MEMBER reads as USER', () => {
    expect(normalizeRole('MEMBER')).toBe('USER');
    expect(roles.map((role) => isManager(actor(role)))).toEqual([true, true, false]);
  });

  test('who may create, edit and assign', () => {
    expect(roles.map((role) => canCreateUser(actor('ADMIN'), role))).toEqual([true, true, true]);
    expect(roles.map((role) => canCreateUser(actor('OWNER'), role))).toEqual([false, false, true]);
    expect(roles.map((role) => canCreateUser(actor('USER'), role))).toEqual([false, false, false]);
    expect(roles.map((role) => canEditUser(actor('OWNER'), actor(role, 'other')))).toEqual([false, false, true]);
    expect(canEditUser(actor('OWNER'), actor('OWNER'))).toBe(true);
    expect(canEditUser(actor('USER'), actor('USER'))).toBe(false);
    expect(canAssignRole(actor('ADMIN'), actor('USER', 'x'))).toBe(true);
    expect(canAssignRole(actor('ADMIN'), actor('ADMIN'))).toBe(false);
    expect(canAssignRole(actor('OWNER'), actor('USER', 'x'))).toBe(false);
    expect(canAssignRole(actor('USER'), actor('USER', 'x'))).toBe(false);
  });

  test('who may reset a password', () => {
    expect(roles.map((role) => canResetPassword(actor('ADMIN'), actor(role, 'other'), []))).toEqual([true, true, true]);
    expect(roles.map((role) => canResetPassword(actor('OWNER'), actor(role, 'other'), []))).toEqual([false, false, true]);
    expect(roles.map((role) => canResetPassword(actor('USER'), actor(role, 'other'), []))).toEqual([false, false, false]);
    expect(roles.map((role) => canResetPassword(actor(role), actor(role), []))).toEqual([false, false, false]);
    expect(canResetPassword(actor('OWNER'), { ...actor('USER', 'x'), phone: '0900000000' }, ['0900000000'])).toBe(false);
  });

  test('the last active admin stays', () => {
    const admin = { role: 'ADMIN' as Role, isActive: true };
    expect(removesLastAdmin(admin, { role: 'USER', isActive: true }, 0)).toBe(true);
    expect(removesLastAdmin(admin, { role: 'ADMIN', isActive: false }, 0)).toBe(true);
    expect(removesLastAdmin(admin, { role: 'USER', isActive: true }, 1)).toBe(false);
  });

  test('environment admins', () => {
    expect(envAdminPhones(' 0900000000 , 0911111111,')).toEqual(['0900000000', '0911111111']);
    expect(envAdminPhones('')).toEqual([]);
    expect(envAdminPhones(undefined)).toEqual([]);
    expect(effectiveRole({ phone: '0900000000', role: 'USER' }, ['0900000000'])).toBe('ADMIN');
    expect(effectiveRole({ phone: '', role: 'USER' }, [])).toBe('USER');
  });

  test('a user only reads their own money and contact details', () => {
    const session = {
      participants: [{ userId: 'user', userPhone: '1', totalPaid: 5 }, { userId: 'x', userPhone: '2', totalPaid: 5 }],
      advances: [{ userId: 'x' }, { userId: 'user' }],
    } as Session;
    const seen = sanitizeSessionForUser(session, actor('USER'));
    expect(seen.participants.map((item) => [item.userPhone, item.totalPaid])).toEqual([['1', 5], [undefined, 0]]);
    expect(seen.advances).toHaveLength(1);
    expect(sanitizeSessionForUser(session, actor('OWNER'))).toBe(session);
    const report = { userId: 'x', phone: '2', bankAccount: '9', netDebt: 5 } as MemberReport;
    expect(redactMemberReport(report, actor('USER'))).toMatchObject({ phone: '', netDebt: null });
    expect(redactMemberReport(report, actor('ADMIN'))).toBe(report);
    const payments = [{ payerId: 'user' }, { payerId: 'x' }, { payerId: 'x', paidById: 'user' }] as Payment[];
    expect(visiblePayments(payments, actor('USER'))).toHaveLength(2);
  });
});
