import { LABELS } from '@/lib/labels';
import { USERNAME_PATTERN } from '@/lib/username';
import type { Gender, Role, User } from '@/lib/types';

export type UserRow = Omit<User, 'password' | 'passwordChangedAt'>;

export type UserFilter = 'ALL' | Role | 'INACTIVE';

export type UserFormValues = {
  name: string;
  phone: string;
  username: string;
  email: string;
  gender: Gender | '';
  bankName: string;
  bankAccount: string;
  role: Role;
  isActive: boolean;
};

const OPTIONAL_FIELDS = ['phone', 'username', 'email', 'bankName', 'bankAccount'] as const;

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: LABELS.admin,
  OWNER: LABELS.owner,
  USER: LABELS.members,
};

export function matchesFilter(user: UserRow, filter: UserFilter): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'INACTIVE') return !user.isActive;
  return user.role === filter;
}

export function filterUsers(users: UserRow[], filter: UserFilter, query: string): UserRow[] {
  const q = query.trim().toLowerCase();
  return users.filter((user) => (
    matchesFilter(user, filter) && (!q || [user.name, user.phone, user.username].some((value) => value?.toLowerCase().includes(q)))
  ));
}

export function countUsers(users: UserRow[]): Record<UserFilter, number> {
  const count = (filter: UserFilter) => users.filter((user) => matchesFilter(user, filter)).length;
  return {
    ALL: count('ALL'),
    ADMIN: count('ADMIN'),
    OWNER: count('OWNER'),
    USER: count('USER'),
    INACTIVE: count('INACTIVE'),
  };
}

export function userForm(user?: UserRow): UserFormValues {
  return {
    name: user?.name ?? '',
    phone: user?.phone ?? '',
    username: user?.username ?? '',
    email: user?.email ?? '',
    gender: user?.gender ?? '',
    bankName: user?.bankName ?? '',
    bankAccount: user?.bankAccount ?? '',
    role: user?.role ?? 'USER',
    isActive: user?.isActive ?? true,
  };
}

export function isValidPhone(phone: string): boolean {
  return /^\d{8,15}$/.test(phone.trim());
}

export function isValidUsername(username: string): boolean {
  return USERNAME_PATTERN.test(username.trim().toLowerCase());
}

function profileBody(form: UserFormValues) {
  return {
    name: form.name.trim(),
    phone: form.phone.trim(),
    username: form.username.trim().toLowerCase(),
    email: form.email.trim().toLowerCase(),
    bankName: form.bankName.trim(),
    bankAccount: form.bankAccount.trim(),
    ...(form.gender ? { gender: form.gender } : {}),
  };
}

export function createBody(form: UserFormValues, withRole: boolean) {
  const body: Partial<ReturnType<typeof profileBody>> & { role?: Role } = profileBody(form);
  for (const field of OPTIONAL_FIELDS) {
    if (!body[field]) delete body[field];
  }
  return withRole ? { ...body, role: form.role } : body;
}

export function updateBody(form: UserFormValues, isSelf: boolean) {
  return { ...profileBody(form), ...(isSelf ? {} : { isActive: form.isActive }) };
}

export function hasProfileChanges(user: UserRow, form: UserFormValues, isSelf: boolean): boolean {
  return Object.entries(updateBody(form, isSelf))
    .some(([field, value]) => value !== (user[field as keyof UserRow] ?? ''));
}
