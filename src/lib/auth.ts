import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import { getDb } from './db';
import { User, Role } from './types';
import { effectiveRole, isEnvAdmin, isTokenRevoked } from './policy';
import { createEnvAdmin } from './env-admin';

const configuredJwtSecret = process.env.JWT_SECRET;
if (process.env.NODE_ENV === 'production' && (!configuredJwtSecret || configuredJwtSecret.length < 32)) {
  throw new Error('JWT_SECRET phải được cấu hình tối thiểu 32 ký tự ở production');
}
const JWT_SECRET = configuredJwtSecret || 'development-only-badminton-secret-change-me';
const COOKIE_NAME = 'badminton_token';

export interface AuthSessionUser {
  id: string;
  name: string;
  phone: string;
  role: Role;
  email?: string;
  avatarUrl?: string;
}

export function signToken(user: AuthSessionUser): string {
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role,
      email: user.email,
    },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
}

export function verifyToken(token: string): (AuthSessionUser & { iat?: number }) | null {
  try {
    return jwt.verify(token, JWT_SECRET) as AuthSessionUser & { iat?: number };
  } catch {
    return null;
  }
}

export function setAuthCookie(response: NextResponse, user: AuthSessionUser) {
  response.cookies.set(COOKIE_NAME, signToken(user), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 30 * 24 * 60 * 60,
  });
}

export async function getCurrentUser(): Promise<AuthSessionUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;
    const claims = verifyToken(token);
    if (!claims?.id) return null;
    const db = await getDb();
    const user = await db.collection<User>('users').findOne({ id: claims.id, isActive: true });
    if (!user || isTokenRevoked(claims.iat, user.passwordChangedAt)) return null;
    return {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: effectiveRole(user),
      email: user.email,
      avatarUrl: user.avatarUrl,
    };
  } catch {
    return null;
  }
}

export async function findLoginUser(login: string): Promise<User | null> {
  if (!login) return null;
  const field = /^\d+$/.test(login) ? 'phone' : login.includes('@') ? 'email' : 'username';
  const matches = await (await getDb()).collection<User>('users').find({ [field]: login }).limit(2).toArray();
  return matches.length === 1 ? matches[0] : null;
}

export async function authenticateUser(login: string, passwordPlain: string): Promise<User | null> {
  if (isEnvAdmin(login)) await createEnvAdmin(login, passwordPlain);
  const user = await findLoginUser(login);
  if (!user?.isActive || !user.password) return null;

  const isMatch = await bcrypt.compare(passwordPlain, user.password);
  if (!isMatch) return null;

  return { ...user, role: effectiveRole(user) };
}
