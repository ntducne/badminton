import type { AuthSessionUser } from './auth';
import { writeAudit } from './audit';
import { getDb } from './db';
import { netPaid, paymentStateFilter } from './payment-math';
import { ServiceError, withTransaction } from './service';
import type { InventoryMovement, Payment, Session, ShuttlecockBatch, TreasuryEntry } from './types';

const notFound = () => new ServiceError('Không tìm thấy lô cầu', 404);
const changed = () => new ServiceError('Lô cầu vừa được cập nhật', 409);

export function isBatchUntouched(
  batch: Pick<ShuttlecockBatch, 'totalBalls' | 'remainingBalls'>,
  movements: Pick<InventoryMovement, 'type'>[]
): boolean {
  return batch.remainingBalls === batch.totalBalls && movements.every((movement) => movement.type === 'PURCHASE');
}

export async function getShuttleBatch(id: string) {
  const db = await getDb();
  const batch = await db.collection<ShuttlecockBatch>('shuttle_batches').findOne({ id }, { projection: { _id: 0 } });
  if (!batch) throw notFound();
  const movements = await db.collection<InventoryMovement>('inventory_movements')
    .find({ batchId: id }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray();
  const sessions = await db.collection<Session>('sessions').find({
    $or: [
      { id: { $in: movements.flatMap((movement) => (movement.sessionId ? [movement.sessionId] : [])) } },
      { 'shuttleUsages.batchId': id },
    ],
  }).sort({ sessionDate: -1 }).toArray();
  return {
    batch,
    movements,
    sessions: sessions.map((session) => ({
      sessionId: session.id,
      sessionCode: session.sessionCode,
      sessionDate: session.sessionDate,
      status: session.status,
      ballsUsed: session.shuttleUsages.filter((usage) => usage.batchId === id)
        .reduce((sum, usage) => sum + usage.ballsUsed, 0),
    })),
  };
}

export async function updateShuttleBatch(
  id: string,
  version: number,
  changes: { brandName?: string; notes?: string },
  actor: AuthSessionUser,
  requestId: string
) {
  return withTransaction(async (db, mongoSession) => {
    const batches = db.collection<ShuttlecockBatch>('shuttle_batches');
    const current = await batches.findOne({ id }, { session: mongoSession, projection: { _id: 0 } });
    if (!current) throw notFound();
    if (current.cancelledAt || (current.version || 0) !== version) throw changed();
    const next = { ...current, ...changes, version: version + 1, updatedAt: new Date().toISOString() };
    await batches.replaceOne({ id }, next, { session: mongoSession });
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'SHUTTLE_BATCH', entityId: id, action: 'UPDATE', oldData: current, newData: next,
    });
    return next;
  });
}

export async function cancelShuttleBatch(
  id: string, version: number, reason: string, actor: AuthSessionUser, requestId: string
) {
  return withTransaction(async (db, mongoSession) => {
    const options = { session: mongoSession };
    const batches = db.collection<ShuttlecockBatch>('shuttle_batches');
    const current = await batches.findOne({ id }, { ...options, projection: { _id: 0 } });
    if (!current) throw notFound();
    if (current.cancelledAt) return current;
    if ((current.version || 0) !== version) throw changed();
    const movements = db.collection<InventoryMovement>('inventory_movements');
    const history = await movements.find({ batchId: id }, options).toArray();
    const planned = await db.collection('sessions')
      .findOne({ 'shuttleUsages.batchId': id, status: { $ne: 'CANCELLED' } }, options);
    if (planned || !isBatchUntouched(current, history)) {
      throw new ServiceError('Lô cầu đã được sử dụng, không thể hủy', 409, 'BATCH_IN_USE');
    }
    const now = new Date().toISOString();

    const treasury = db.collection<TreasuryEntry>('treasury');
    const purchase = await treasury.findOne(
      { id: `treasury:shuttle-purchase:${id}` }, { ...options, projection: { _id: 0 } }
    );
    if (purchase && !(await treasury.findOne({ reversesEntryId: purchase.id }, options))) {
      await treasury.insertOne({
        ...purchase,
        id: `treasury:reversal:${crypto.randomUUID()}`,
        type: 'REVERSAL',
        direction: 'IN',
        reversesEntryId: purchase.id,
        description: reason,
        createdByUserId: actor.id,
        createdByName: actor.name,
        createdAt: now,
      }, options);
    }
    const payments = db.collection<Payment>('payments');
    const advance = await payments.findOne({ id: `payment:shuttle-advance:${id}` }, options);
    if (advance && netPaid(advance) > 0) {
      throw new ServiceError('Khoản ứng đã được hoàn, không thể hủy', 409, 'ADVANCE_ALREADY_PAID');
    }
    if (advance && advance.status !== 'CANCELLED') {
      await payments.updateOne(paymentStateFilter(advance), {
        $set: { status: 'CANCELLED', cancelledAt: now, cancelledReason: reason, updatedAt: now },
        $inc: { version: 1 },
      }, options);
    }

    await movements.insertOne({
      id: `inventory:cancel:${id}`,
      batchId: id,
      type: 'REVERSAL',
      quantity: -current.remainingBalls,
      unitCost: current.pricePerBall,
      reversesMovementId: `inventory:purchase:${id}`,
      reason,
      createdByUserId: actor.id,
      createdByName: actor.name,
      createdAt: now,
    }, options);
    const next = {
      ...current, remainingBalls: 0, cancelledAt: now, cancelReason: reason, updatedAt: now, version: version + 1,
    };
    await batches.replaceOne({ id }, next, options);
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'SHUTTLE_BATCH', entityId: id, action: 'CANCEL', oldData: current, newData: next, reason,
    });
    return next;
  });
}
