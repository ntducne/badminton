import bcrypt from 'bcryptjs';
import type { ClientSession, Db } from 'mongodb';
import type { AuthSessionUser } from './auth';
import { writeAudit } from './audit';
import { getDb } from './db';
import { clearLoginFailures } from './login-limit';
import { canAssignRole, canCreateUser, canEditUser, canResetPassword, effectiveRole, envAdminPhones, isEnvAdmin, publicUser, removesLastAdmin } from './policy';
import { ServiceError, withTransaction } from './service';
import { updateOpenSessions, withGender } from './session-members';
import type { Gender, QuarterMember, Role, User } from './types';

export const DEFAULT_PASSWORD = '123456';

export type ProfileInput = {
  name?: string;
  phone?: string;
  username?: string;
  email?: string;
  gender?: Gender;
  bankName?: string;
  bankAccount?: string;
};

const PROFILE_FIELDS = ['name', 'phone', 'username', 'email', 'gender', 'bankName', 'bankAccount'] as const;

const forbidden = () => new ServiceError('Bạn không có quyền thực hiện thao tác này', 403, 'FORBIDDEN');
const notFound = () => new ServiceError('Không tìm thấy thành viên trong quý', 404, 'USER_NOT_FOUND');

export function profileChanges(user: User, input: ProfileInput): ProfileInput {
  return Object.fromEntries(
    PROFILE_FIELDS
      .filter((field) => input[field] !== undefined && (input[field] || '') !== (user[field] || ''))
      .map((field) => [field, input[field]])
  );
}

const LOGIN_FIELDS = [
  { field: 'phone', message: 'Số điện thoại đã được sử dụng', code: 'PHONE_IN_USE' },
  { field: 'username', message: 'Tên đăng nhập đã được sử dụng', code: 'USERNAME_IN_USE' },
  { field: 'email', message: 'Email đã được sử dụng', code: 'EMAIL_IN_USE' },
] as const;

async function assertLoginFree(db: Db, mongoSession: ClientSession, input: ProfileInput, userId = '') {
  for (const { field, message, code } of LOGIN_FIELDS) {
    const value = input[field];
    if (!value) continue;
    const other = await db.collection<User>('users').findOne(
      { [field]: value, id: { $ne: userId } }, { session: mongoSession }
    );
    if (other) throw new ServiceError(message, 409, code);
  }
}

function assertCanLogin(user: ProfileInput) {
  if (!user.phone && !user.username) throw new ServiceError('Số điện thoại không hợp lệ', 400, 'LOGIN_REQUIRED');
}

export function assertAdminPhoneAllowed(phone: string, actor: AuthSessionUser) {
  if (isEnvAdmin(phone) && actor.role !== 'ADMIN') throw forbidden();
}

const envAdminLocked = () => new ServiceError('Tài khoản này được cấu hình trong env, không thể đổi', 409, 'ENV_ADMIN');

export async function saveProfile(
  db: Db,
  mongoSession: ClientSession,
  target: User,
  changes: ProfileInput,
  actor: AuthSessionUser
) {
  if (Object.keys(changes).length === 0) return;
  if (!canEditUser(actor, { id: target.id, role: effectiveRole(target) })) throw forbidden();
  if (changes.phone !== undefined) {
    if (isEnvAdmin(target.phone)) throw envAdminLocked();
    assertAdminPhoneAllowed(changes.phone, actor);
  }
  assertCanLogin({ ...target, ...changes });
  await assertLoginFree(db, mongoSession, changes, target.id);
  await db.collection<User>('users').updateOne(
    { id: target.id },
    { $set: { ...changes, updatedAt: new Date().toISOString() } },
    { session: mongoSession }
  );
  const memberChanges = {
    ...(changes.name ? { userName: changes.name } : {}),
    ...(changes.phone !== undefined ? { userPhone: changes.phone } : {}),
  };
  if (Object.keys(memberChanges).length > 0) {
    await db.collection<QuarterMember>('quarter_members').updateMany(
      { userId: target.id, isActive: true }, { $set: memberChanges }, { session: mongoSession }
    );
  }
  const { gender } = changes;
  if (gender) {
    await updateOpenSessions(
      db, mongoSession, { userId: target.id }, (session) => withGender(session, target.id, gender)
    );
  }
}

export async function listUsers() {
  const users = await (await getDb()).collection<User>('users').find({}).sort({ name: 1 }).toArray();
  return users.map(publicUser);
}

export async function getUser(id: string) {
  const user = await (await getDb()).collection<User>('users').findOne({ id });
  if (!user) throw notFound();
  return publicUser(user);
}

export async function createUser(
  input: ProfileInput & { name: string; role?: Role },
  actor: AuthSessionUser,
  requestId: string
) {
  const role = input.role || 'USER';
  if (!canCreateUser(actor, role)) throw forbidden();
  const phone = input.phone || '';
  assertCanLogin(input);
  assertAdminPhoneAllowed(phone, actor);
  const password = await bcrypt.hash(DEFAULT_PASSWORD, 10);
  return withTransaction(async (db, mongoSession) => {
    await assertLoginFree(db, mongoSession, input);
    const now = new Date().toISOString();
    const user: User = {
      ...input,
      phone,
      id: `u-${crypto.randomUUID()}`,
      password,
      role,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection<User>('users').insertOne({ ...user }, { session: mongoSession });
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'USER', entityId: user.id, action: 'CREATE', newData: publicUser(user),
    });
    return publicUser(user);
  }, ['users']);
}

async function otherActiveAdmins(db: Db, mongoSession: ClientSession, userId: string) {
  return db.collection<User>('users').countDocuments(
    { id: { $ne: userId }, isActive: true, $or: [{ role: 'ADMIN' }, { phone: { $in: envAdminPhones() } }] },
    { session: mongoSession }
  );
}

async function reloadActor(db: Db, mongoSession: ClientSession, actor: AuthSessionUser) {
  const current = await db.collection<User>('users').findOne(
    { id: actor.id, isActive: true }, { session: mongoSession }
  );
  if (!current) throw forbidden();
  return { ...actor, role: effectiveRole(current) };
}

export async function updateUser(
  id: string,
  input: ProfileInput & { isActive?: boolean },
  actor: AuthSessionUser,
  requestId: string
) {
  return withTransaction(async (db, mongoSession) => {
    const current = await reloadActor(db, mongoSession, actor);
    const users = db.collection<User>('users');
    const target = await users.findOne({ id }, { session: mongoSession });
    if (!target) throw notFound();
    const role = effectiveRole(target);
    if (!canEditUser(current, { id, role })) throw forbidden();
    const { isActive, ...profile } = input;
    if (isActive !== undefined && isActive !== target.isActive) {
      if (id === current.id) throw forbidden();
      if (!isActive && isEnvAdmin(target.phone)) throw envAdminLocked();
      if (removesLastAdmin(
        { role, isActive: target.isActive }, { role, isActive }, await otherActiveAdmins(db, mongoSession, id)
      )) {
        throw new ServiceError('Phải còn ít nhất một admin', 409, 'LAST_ADMIN');
      }
      await users.updateOne(
        { id }, { $set: { isActive, updatedAt: new Date().toISOString() } }, { session: mongoSession }
      );
    }
    await saveProfile(db, mongoSession, target, profileChanges(target, profile), current);
    const updated = await users.findOne({ id }, { session: mongoSession });
    await writeAudit(db, mongoSession, current, requestId, {
      entityType: 'USER', entityId: id, action: 'UPDATE',
      oldData: publicUser(target), newData: publicUser(updated!),
    });
    return publicUser(updated!);
  }, ['users']);
}

export async function setUserRole(id: string, role: Role, actor: AuthSessionUser, requestId: string) {
  return withTransaction(async (db, mongoSession) => {
    const current = await reloadActor(db, mongoSession, actor);
    const users = db.collection<User>('users');
    const target = await users.findOne({ id }, { session: mongoSession });
    if (!target) throw notFound();
    const previous = effectiveRole(target);
    if (!canAssignRole(current, { id, role: previous })) throw forbidden();
    if (role !== 'ADMIN' && isEnvAdmin(target.phone)) throw envAdminLocked();
    if (removesLastAdmin(
      { role: previous, isActive: target.isActive },
      { role, isActive: target.isActive },
      await otherActiveAdmins(db, mongoSession, id)
    )) {
      throw new ServiceError('Phải còn ít nhất một admin', 409, 'LAST_ADMIN');
    }
    const updatedAt = new Date().toISOString();
    await users.updateOne({ id }, { $set: { role, updatedAt } }, { session: mongoSession });
    await writeAudit(db, mongoSession, current, requestId, {
      entityType: 'USER', entityId: id, action: 'CHANGE_ROLE', oldData: { role: previous }, newData: { role },
    });
    return publicUser({ ...target, role, updatedAt });
  }, ['users']);
}

export async function resetUserPassword(id: string, actor: AuthSessionUser, requestId: string) {
  const password = await bcrypt.hash(DEFAULT_PASSWORD, 10);
  await withTransaction(async (db, mongoSession) => {
    const current = await reloadActor(db, mongoSession, actor);
    const users = db.collection<User>('users');
    const target = await users.findOne({ id }, { session: mongoSession });
    if (!target) throw notFound();
    if (!canResetPassword(current, { id, role: effectiveRole(target) })) throw forbidden();
    const now = new Date().toISOString();
    await users.updateOne(
      { id }, { $set: { password, passwordChangedAt: now, updatedAt: now } }, { session: mongoSession }
    );
    await writeAudit(db, mongoSession, current, requestId, {
      entityType: 'USER', entityId: id, action: 'RESET_PASSWORD',
    });
  }, ['users']);
  await clearLoginFailures(await getDb(), id);
}

export async function changeOwnPassword(
  actor: AuthSessionUser,
  currentPassword: string,
  newPassword: string,
  requestId: string
) {
  const password = await bcrypt.hash(newPassword, 10);
  await withTransaction(async (db, mongoSession) => {
    const users = db.collection<User>('users');
    const user = await users.findOne({ id: actor.id, isActive: true }, { session: mongoSession });
    if (!user?.password || !(await bcrypt.compare(currentPassword, user.password))) {
      throw new ServiceError('Mật khẩu hiện tại không đúng', 400, 'INVALID_CURRENT_PASSWORD');
    }
    const now = new Date().toISOString();
    await users.updateOne(
      { id: actor.id }, { $set: { password, passwordChangedAt: now, updatedAt: now } }, { session: mongoSession }
    );
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'USER', entityId: actor.id, action: 'CHANGE_PASSWORD',
    });
  });
}
