import type { ClientSession, Db } from 'mongodb';
import type { AuthSessionUser } from './auth';
import { writeAudit } from './audit';
import { getDb } from './db';
import { netPaid, paymentStateFilter } from './payment-math';
import { assertQuarterOpen, ServiceError, touchQuarter, withTransaction } from './service';
import type {
  CourtRental, GeneralExpense, Payment, Quarter, SpendRecord, TreasuryEntry, User, Venue,
} from './types';

export type SpendInput = {
  quarterId?: string;
  amount: number;
  isPaidFromTreasury: boolean;
  payerUserId?: string;
  payerName?: string;
  notes?: string;
};

export type CourtRentalInput = SpendInput & { venueId: string; periodStart: string; periodEnd: string };
export type GeneralExpenseInput = SpendInput & { title: string };

type Kind = {
  collection: 'court_rentals' | 'general_expenses';
  entity: 'COURT_RENTAL' | 'GENERAL_EXPENSE';
  entryType: 'COURT_EXPENSE' | 'OTHER_EXPENSE';
};

export const COURT_RENTAL: Kind = { collection: 'court_rentals', entity: 'COURT_RENTAL', entryType: 'COURT_EXPENSE' };
export const GENERAL_EXPENSE: Kind = { collection: 'general_expenses', entity: 'GENERAL_EXPENSE', entryType: 'OTHER_EXPENSE' };

const notFound = () => new ServiceError('Dữ liệu không hợp lệ', 404, 'RECORD_NOT_FOUND');

async function insertSpend<T extends SpendRecord>(
  db: Db,
  mongoSession: ClientSession,
  kind: Kind,
  input: SpendInput,
  extra: Omit<T, keyof SpendRecord>,
  description: string,
  actor: AuthSessionUser,
  requestId: string
): Promise<T> {
  const quarter = input.quarterId
    ? await touchQuarter(db, mongoSession, input.quarterId)
    : await db.collection<Quarter>('quarters').findOne({ status: 'ACTIVE' }, { session: mongoSession });
  if (!quarter) throw new ServiceError('Không tìm thấy quý', 404);
  if (!input.quarterId) await touchQuarter(db, mongoSession, quarter.id);
  assertQuarterOpen(quarter);

  const now = new Date().toISOString();
  const id = `${kind.entity.toLowerCase()}-${crypto.randomUUID()}`;
  const record = {
    ...extra,
    id,
    quarterId: quarter.id,
    amount: input.amount,
    isPaidFromTreasury: input.isPaidFromTreasury,
    notes: input.notes,
    status: 'ACTIVE',
    version: 0,
    createdByUserId: actor.id,
    createdByName: actor.name,
    createdAt: now,
    updatedAt: now,
  } as unknown as T;

  if (input.isPaidFromTreasury) {
    record.treasuryEntryId = `treasury:${id}`;
    await db.collection<TreasuryEntry>('treasury').insertOne({
      id: record.treasuryEntryId,
      quarterId: quarter.id,
      sourceId: id,
      type: kind.entryType,
      amount: input.amount,
      direction: 'OUT',
      status: 'POSTED',
      description,
      createdByUserId: actor.id,
      createdByName: actor.name,
      createdAt: now,
    }, { session: mongoSession });
  } else {
    const payerId = input.payerUserId || actor.id;
    const payer = await db.collection<User>('users').findOne({ id: payerId }, { session: mongoSession });
    if (!payer) throw new ServiceError('Không tìm thấy thành viên trong quý', 404, 'USER_NOT_FOUND');
    record.payerUserId = payerId;
    record.payerName = payer.name;
    record.paymentId = `payment:advance:${id}`;
    await db.collection<Payment>('payments').insertOne({
      id: record.paymentId,
      payerType: 'MEMBER',
      payerId,
      payerName: record.payerName,
      quarterId: quarter.id,
      direction: 'PAYABLE',
      expectedAmount: input.amount,
      paidAmount: 0,
      refundedAmount: 0,
      status: 'PENDING',
      reference: `${kind.entity}:${id}`,
      dueAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      version: 0,
      createdAt: now,
      updatedAt: now,
    }, { session: mongoSession });
  }
  await db.collection<SpendRecord>(kind.collection).insertOne({ ...record }, { session: mongoSession });
  await writeAudit(db, mongoSession, actor, requestId, {
    entityType: kind.entity, entityId: id, action: 'CREATE', newData: record,
  });
  return record;
}

export async function createCourtRental(input: CourtRentalInput, actor: AuthSessionUser, requestId: string) {
  return withTransaction(async (db, mongoSession) => {
    const venue = await db.collection<Venue>('venues').findOne({ id: input.venueId }, { session: mongoSession });
    if (!venue) throw new ServiceError('Dữ liệu không hợp lệ', 404, 'VENUE_NOT_FOUND');
    return insertSpend<CourtRental>(db, mongoSession, COURT_RENTAL, input, {
      venueId: venue.id, venueName: venue.name, periodStart: input.periodStart, periodEnd: input.periodEnd,
    }, venue.name, actor, requestId);
  });
}

export async function createGeneralExpense(input: GeneralExpenseInput, actor: AuthSessionUser, requestId: string) {
  return withTransaction((db, mongoSession) => insertSpend<GeneralExpense>(
    db, mongoSession, GENERAL_EXPENSE, input, { title: input.title }, input.title, actor, requestId
  ));
}

export async function listSpend<T extends SpendRecord>(kind: Kind, filter: Record<string, string>) {
  const records = await (await getDb()).collection<SpendRecord>(kind.collection)
    .find(filter, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray();
  return {
    records: records as unknown as T[],
    totalAmount: records.filter((record) => record.status === 'ACTIVE').reduce((sum, record) => sum + record.amount, 0),
  };
}

export async function getSpend<T extends SpendRecord>(kind: Kind, id: string) {
  const record = await (await getDb()).collection<SpendRecord>(kind.collection)
    .findOne({ id }, { projection: { _id: 0 } });
  if (!record) throw notFound();
  return record as unknown as T;
}

export async function updateSpend(
  kind: Kind,
  id: string,
  version: number,
  changes: { notes?: string; title?: string; periodStart?: string; periodEnd?: string },
  actor: AuthSessionUser,
  requestId: string
) {
  return withTransaction(async (db, mongoSession) => {
    const records = db.collection<SpendRecord>(kind.collection);
    const current = await records.findOne({ id }, { session: mongoSession, projection: { _id: 0 } });
    if (!current) throw notFound();
    if (current.status !== 'ACTIVE' || current.version !== version) {
      throw new ServiceError('Dữ liệu vừa được cập nhật, vui lòng tải lại', 409, 'RECORD_CHANGED');
    }
    assertQuarterOpen(await touchQuarter(db, mongoSession, current.quarterId));
    const next = { ...current, ...changes, version: version + 1, updatedAt: new Date().toISOString() };
    const period = next as Partial<CourtRental>;
    if (period.periodStart && period.periodEnd && period.periodEnd < period.periodStart) {
      throw new ServiceError('Ngày kết thúc phải sau ngày bắt đầu', 400, 'INVALID_DATE_RANGE');
    }
    await records.replaceOne({ id }, next, { session: mongoSession });
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: kind.entity, entityId: id, action: 'UPDATE', oldData: current, newData: next,
    });
    return next;
  });
}

export async function cancelSpend(
  kind: Kind, id: string, version: number, reason: string, actor: AuthSessionUser, requestId: string
) {
  return withTransaction(async (db, mongoSession) => {
    const records = db.collection<SpendRecord>(kind.collection);
    const current = await records.findOne({ id }, { session: mongoSession, projection: { _id: 0 } });
    if (!current) throw notFound();
    if (current.status === 'CANCELLED') return current;
    if (current.version !== version) throw new ServiceError('Dữ liệu vừa được cập nhật, vui lòng tải lại', 409, 'RECORD_CHANGED');
    assertQuarterOpen(await touchQuarter(db, mongoSession, current.quarterId));
    const now = new Date().toISOString();

    if (current.treasuryEntryId) {
      const treasury = db.collection<TreasuryEntry>('treasury');
      await treasury.insertOne({
        id: `treasury:reversal:${crypto.randomUUID()}`,
        quarterId: current.quarterId,
        sourceId: id,
        type: 'REVERSAL',
        amount: current.amount,
        direction: 'IN',
        status: 'POSTED',
        reversesEntryId: current.treasuryEntryId,
        description: reason,
        createdByUserId: actor.id,
        createdByName: actor.name,
        createdAt: now,
      }, { session: mongoSession });
    }
    if (current.paymentId) {
      const payments = db.collection<Payment>('payments');
      const payment = await payments.findOne({ id: current.paymentId }, { session: mongoSession });
      if (payment && netPaid(payment) > 0) {
        throw new ServiceError('Khoản ứng đã được hoàn, không thể hủy', 409, 'ADVANCE_ALREADY_PAID');
      }
      if (payment) {
        await payments.updateOne(paymentStateFilter(payment), {
          $set: { status: 'CANCELLED', cancelledAt: now, cancelledReason: reason, updatedAt: now },
          $inc: { version: 1 },
        }, { session: mongoSession });
      }
    }
    const next: SpendRecord = {
      ...current, status: 'CANCELLED', cancelledAt: now, cancelReason: reason, updatedAt: now, version: version + 1,
    };
    await records.replaceOne({ id }, next, { session: mongoSession });
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: kind.entity, entityId: id, action: 'CANCEL', oldData: current, newData: next, reason,
    });
    return next;
  });
}
