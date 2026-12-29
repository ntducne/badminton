import type { ClientSession, Db } from 'mongodb';
import { getDb, getMongoClient } from './db';
import { ensureOperationalIndexes } from './db-indexes';
import { isQuarterFrozen } from './session-state';
import type { Quarter } from './types';

export class ServiceError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
    public readonly code?: string,
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ServiceError';
  }
}

export async function withTransaction<T>(
  work: (db: Db, mongoSession: ClientSession) => Promise<T>,
  locks: string[] = []
): Promise<T> {
  const client = await getMongoClient();
  const db = await getDb();
  await ensureOperationalIndexes(db);
  for (const scope of locks) {
    await db.collection<{ _id: string; revision: number }>('locks')
      .updateOne({ _id: scope }, { $inc: { revision: 1 } }, { upsert: true });
  }
  const mongoSession = client.startSession();
  let result: { value: T } | undefined;
  try {
    await mongoSession.withTransaction(async () => {
      for (const scope of locks) {
        await db.collection<{ _id: string; revision: number }>('locks')
          .updateOne({ _id: scope }, { $inc: { revision: 1 } }, { session: mongoSession });
      }
      result = { value: await work(db, mongoSession) };
    }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
  } finally {
    await mongoSession.endSession();
  }
  return result!.value;
}

export async function touchQuarter(db: Db, mongoSession: ClientSession, quarterId: string): Promise<Quarter> {
  const quarter = await db.collection<Quarter>('quarters').findOneAndUpdate(
    { id: quarterId },
    { $inc: { revision: 1 } },
    { session: mongoSession, returnDocument: 'after', projection: { _id: 0 } }
  );
  if (!quarter) throw new ServiceError('Không tìm thấy quý', 404);
  return quarter;
}

export function assertQuarterOpen(quarter: Pick<Quarter, 'status'>): void {
  if (isQuarterFrozen(quarter)) {
    throw new ServiceError('Không thể đổi cấu hình sau khi quyết toán quý', 409, 'QUARTER_SETTLED');
  }
}
