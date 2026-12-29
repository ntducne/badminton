import { describe, test, expect } from 'bun:test';
import {
  countUsers, createBody, filterUsers, hasProfileChanges, isValidPhone, isValidUsername, updateBody, userForm, type UserRow,
} from '../src/components/users/user-format';

const row = (over: Partial<UserRow>): UserRow => ({
  id: 'u', name: 'An', phone: '0900000001', role: 'USER', isActive: true, createdAt: '', updatedAt: '', ...over,
});

const users = [
  row({ id: 'a', name: 'Admin', phone: '0911111111', role: 'ADMIN' }),
  row({ id: 'o', name: 'Owner', role: 'OWNER', isActive: false }),
  row({ id: 'm', name: 'Bình' }),
];

describe('user screen', () => {
  test('counts and filters', () => {
    expect(countUsers(users)).toEqual({ ALL: 3, ADMIN: 1, OWNER: 1, USER: 1, INACTIVE: 1 });
    expect(filterUsers(users, 'OWNER', '').map((user) => user.id)).toEqual(['o']);
    expect(filterUsers(users, 'INACTIVE', '').map((user) => user.id)).toEqual(['o']);
    expect(filterUsers(users, 'ALL', ' bìn ').map((user) => user.id)).toEqual(['m']);
    expect(filterUsers(users, 'ALL', '0911').map((user) => user.id)).toEqual(['a']);
    expect(filterUsers(users, 'ADMIN', 'owner')).toEqual([]);
  });

  test('phone', () => {
    expect([' 09000000 ', '1234567', '0900-000-000'].map(isValidPhone)).toEqual([true, false, false]);
  });

  test('username', () => {
    expect([' HoaiTTT ', 'ab', '1abc', 'hoài', 'a b c'].map(isValidUsername)).toEqual([true, false, false, false, false]);
    const named = [row({ id: 'n', phone: '', username: 'hoaittt' })];
    expect(filterUsers(named, 'ALL', 'HOAIT').map((user) => user.id)).toEqual(['n']);
    expect(createBody({ ...userForm(), name: 'Hoài', username: 'HoaiTTT ' }, false))
      .toEqual({ name: 'Hoài', username: 'hoaittt' });
  });

  test('create body leaves out empty fields and the role of a non admin', () => {
    const form = { ...userForm(), name: ' An ', phone: '0900000001' };
    expect(createBody(form, false)).toEqual({ name: 'An', phone: '0900000001' });
    expect(createBody({ ...form, role: 'OWNER', gender: 'MALE' }, true))
      .toEqual({ name: 'An', phone: '0900000001', role: 'OWNER', gender: 'MALE' });
  });

  test('update body clears text fields and never sends isActive for oneself', () => {
    const user = row({ email: 'a@b.co', bankName: 'VCB' });
    const form = { ...userForm(user), email: '', bankName: ' ' };
    expect(updateBody(form, false)).toEqual({
      name: 'An', phone: '0900000001', username: '', email: '', bankName: '', bankAccount: '', isActive: true,
    });
    expect(updateBody(form, true)).not.toHaveProperty('isActive');
  });

  test('only real profile edits are sent', () => {
    const user = row({});
    expect(hasProfileChanges(user, userForm(user), false)).toBe(false);
    expect(hasProfileChanges(user, { ...userForm(user), role: 'OWNER' }, false)).toBe(false);
    expect(hasProfileChanges(user, { ...userForm(user), isActive: false }, false)).toBe(true);
    expect(hasProfileChanges(user, { ...userForm(user), gender: 'FEMALE' }, false)).toBe(true);
  });
});
