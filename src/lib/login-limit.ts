import type { Db } from 'mongodb';

type LoginAttempt = { _id: string; count: number; expiresAt: Date };

const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60_000;

const attempts = (db: Db) => db.collection<LoginAttempt>('login_attempts');

export async function isLoginBlocked(db: Db, key: string, now = new Date()): Promise<boolean> {
  const attempt = await attempts(db).findOne({ _id: key, expiresAt: { $gt: now } });
  return (attempt?.count || 0) >= MAX_FAILURES;
}

export async function recordLoginFailure(db: Db, key: string, now = new Date()): Promise<void> {
  await attempts(db).deleteOne({ _id: key, expiresAt: { $lte: now } });
  await attempts(db).updateOne(
    { _id: key },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(now.getTime() + WINDOW_MS) } },
    { upsert: true }
  );
}

export async function clearLoginFailures(db: Db, key: string): Promise<void> {
  await attempts(db).deleteOne({ _id: key });
}
