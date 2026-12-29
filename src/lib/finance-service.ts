import type { ClientSession, Db } from 'mongodb';
import type { AuthSessionUser } from './auth';
import { ensureOperationalIndexes } from './db-indexes';
import { getMongoClient } from './db';
import { writeAudit } from './audit';
import { collectionPayment, pendingCollected } from './collection';
import { applyPayerChanges } from './payers';
import { payerKey } from './session-summary';
import { netPaid, paymentOutstanding, paymentStateFilter, paymentStatus } from './payment-math';
import { isQuarterFeePayment, memberFeeStatus } from './quarter-fee';
import { assertQuarterOpen, ServiceError, touchQuarter, withTransaction } from './service';
import { sessionVersionFilter } from './session-state';
import type {
  Payment,
  PaymentEvent,
  PaymentMethod,
  QuarterMember,
  Session,
  SessionParticipant,
  TreasuryDirection,
  TreasuryEntry,
  TreasuryEntryType,
  User,
} from './types';

export class FinanceError extends ServiceError {
  constructor(message: string, status = 400, code?: string) {
    super(message, status, code);
    this.name = 'FinanceError';
  }
}

export { paymentOutstanding, paymentStatus, paymentStateFilter };

export function treasuryTypeFor(payment: Payment, action: 'CONFIRM' | 'REFUND'): TreasuryEntryType {
  if (isQuarterFeePayment(payment)) return 'QUARTER_FEE';
  if (action === 'REFUND') return 'MEMBER_REFUND';
  if (payment.direction === 'PAYABLE') return 'ADVANCE_REFUND';
  return payment.payerType === 'GUEST' ? 'GUEST_PAYMENT' : 'MEMBER_PAYMENT';
}

export function reversalBlockCode(
  entry: Pick<TreasuryEntry, 'type' | 'paymentId' | 'reversesEntryId' | 'sourceId'>
): 'ENTRY_IS_REVERSAL' | 'ENTRY_LINKED_TO_PAYMENT' | 'ENTRY_HAS_SOURCE' | null {
  if (entry.type === 'REVERSAL' || entry.reversesEntryId) return 'ENTRY_IS_REVERSAL';
  if (entry.paymentId) return 'ENTRY_LINKED_TO_PAYMENT';
  return entry.sourceId ? 'ENTRY_HAS_SOURCE' : null;
}

async function updateQuarterMemberFee(db: Db, payment: Payment, delta: number, mongoSession: ClientSession) {
  if (!payment.quarterId || !isQuarterFeePayment(payment)) return;
  assertQuarterOpen(await touchQuarter(db, mongoSession, payment.quarterId));
  const members = db.collection<QuarterMember>('quarter_members');
  const member = await members.findOne(
    payment.quarterMemberId
      ? { id: payment.quarterMemberId }
      : { quarterId: payment.quarterId, userId: payment.payerId },
    { session: mongoSession }
  );
  if (!member) throw new FinanceError('Không tìm thấy thành viên trong quý', 409);
  const paidAmount = Math.max(0, (member.paidAmount || 0) + delta);
  await members.updateOne(
    { id: member.id },
    { $set: { paidAmount, paymentStatus: memberFeeStatus(paidAmount, member.fixedCourtFee) } },
    { session: mongoSession }
  );
}

async function updateParticipantTotals(
  db: Db,
  payment: Payment,
  delta: number,
  mongoSession: ClientSession
) {
  if (!payment.sessionId || !payment.participantId) return;
  const session = await db.collection<Session>('sessions').findOne(
    { id: payment.sessionId },
    { session: mongoSession }
  );
  if (!session) throw new FinanceError('Không tìm thấy buổi đánh của khoản thanh toán', 409);

  let found = false;
  const participants = session.participants.map((participant): SessionParticipant => {
    if (participant.id !== payment.participantId) return participant;
    found = true;
    if (payment.direction === 'RECEIVABLE') {
      const netSettlement = participant.netSettlement - delta;
      return {
        ...participant,
        totalPaid: Math.max(0, (participant.totalPaid || 0) + delta),
        netSettlement,
        debtAmount: Math.max(0, netSettlement),
        paymentStatus: netSettlement > 0 ? 'PARTIAL' : netSettlement < 0 ? 'OVERPAID' : 'PAID',
      };
    }
    const netSettlement = participant.netSettlement + delta;
    return {
      ...participant,
      totalReimbursed: Math.max(0, (participant.totalReimbursed || 0) + delta),
      netSettlement,
      debtAmount: Math.max(0, netSettlement),
      paymentStatus: netSettlement === 0 ? 'PAID' : participant.paymentStatus,
    };
  });
  if (!found) throw new FinanceError('Không tìm thấy người thanh toán trong buổi đánh', 409);

  const result = await db.collection<Session>('sessions').updateOne(
    sessionVersionFilter(session),
    {
      $set: {
        participants,
        version: (session.version || 0) + 1,
        updatedAt: new Date().toISOString(),
      },
    },
    { session: mongoSession }
  );
  if (result.modifiedCount !== 1) {
    throw new FinanceError('Buổi đánh vừa được cập nhật, vui lòng thử lại', 409);
  }
}

type PaymentStep = {
  paymentId: string;
  action: 'CONFIRM' | 'REFUND';
  amount: number;
  method: PaymentMethod;
  reference?: string;
  collectedByUserId?: string;
  eventId: string;
};

function collectionsOf(db: Db, paymentId: string, mongoSession: ClientSession) {
  return db.collection<Payment>('payments')
    .find({ sourcePaymentId: paymentId }, { session: mongoSession, projection: { _id: 0 } }).toArray();
}

async function loadPayment(db: Db, paymentId: string, mongoSession: ClientSession) {
  const payment = await db.collection<Payment>('payments').findOne(
    { id: paymentId },
    { session: mongoSession, projection: { _id: 0 } }
  );
  if (!payment) throw new FinanceError('Không tìm thấy khoản thanh toán', 404);
  if (payment.status === 'CANCELLED') throw new FinanceError('Khoản thanh toán đã bị hủy', 409);
  return payment;
}

export async function applyPaymentStep(
  db: Db,
  mongoSession: ClientSession,
  step: PaymentStep,
  user: AuthSessionUser,
  requestId: string
): Promise<Payment> {
  const { paymentId, action, amount, method, reference, eventId } = step;
  const payment = await loadPayment(db, paymentId, mongoSession);
  const source = payment.sourcePaymentId
    ? await db.collection<Payment>('payments').findOne(
      { id: payment.sourcePaymentId }, { session: mongoSession }
    )
    : null;

  if (action === 'CONFIRM' && (payment.direction === 'PAYABLE' || source) && amount > paymentOutstanding(payment)) {
    throw new FinanceError('Số tiền hoàn khoản ứng vượt quá công nợ', 409);
  }
  if (action === 'REFUND') {
    if (payment.direction !== 'RECEIVABLE' || source) {
      throw new FinanceError('Chỉ khoản tiền đã thu mới có thể hoàn', 409);
    }
    const held = netPaid(payment) - pendingCollected(await collectionsOf(db, payment.id, mongoSession));
    if (amount > held) {
      throw new FinanceError(
        'Số tiền hoàn vượt quá số thực nhận', 409, amount <= netPaid(payment) ? 'COLLECTION_PENDING' : undefined
      );
    }
  }

  let collector: User | null = null;
  if (step.collectedByUserId) {
    collector = await db.collection<User>('users').findOne(
      { id: step.collectedByUserId, isActive: true }, { session: mongoSession }
    );
    if (!collector || payment.direction !== 'RECEIVABLE' || source || collector.id === payment.payerId) {
      throw new FinanceError('Người thu hộ không hợp lệ', 400, 'INVALID_COLLECTOR');
    }
  }

  const now = new Date().toISOString();
  const event: PaymentEvent = {
    id: eventId,
    paymentId,
    action,
    amount,
    method,
    reference,
    confirmedBy: user.id,
    confirmedByName: user.name,
    createdAt: now,
  };
  await db.collection<PaymentEvent>('payment_events').insertOne(event, { session: mongoSession });

  if (collector) {
    await db.collection<Payment>('payments').insertOne(
      collectionPayment(payment, collector, amount, `collect:${eventId}`, now), { session: mongoSession }
    );
  } else {
    const direction: TreasuryDirection = action === 'REFUND'
      ? 'OUT'
      : payment.direction === 'RECEIVABLE' ? 'IN' : 'OUT';
    const entry: TreasuryEntry = {
      id: `treasury:${eventId}`,
      quarterId: payment.quarterId || 'unassigned',
      sessionId: source ? source.sessionId : payment.sessionId,
      settlementId: source ? source.settlementId : payment.settlementId,
      paymentId,
      type: treasuryTypeFor(source || payment, action),
      amount,
      direction,
      status: 'POSTED',
      description: action === 'REFUND'
        ? `Hoàn tiền cho ${payment.payerName}`
        : `${direction === 'IN' ? 'Thu từ' : 'Hoàn khoản ứng cho'} ${payment.payerName}`,
      createdByUserId: user.id,
      createdByName: user.name,
      createdAt: now,
    };
    await db.collection<TreasuryEntry>('treasury').insertOne(entry, { session: mongoSession });
  }

  const delta = action === 'REFUND' ? -amount : amount;
  await updateParticipantTotals(db, payment, delta, mongoSession);
  await updateQuarterMemberFee(db, payment, delta, mongoSession);

  const nextPayment: Payment = {
    ...payment,
    paidAmount: (payment.paidAmount || 0) + (action === 'CONFIRM' ? amount : 0),
    refundedAmount: (payment.refundedAmount || 0) + (action === 'REFUND' ? amount : 0),
    method,
    reference,
    ...(collector ? {
      collectedByUserId: collector.id,
      collectedByName: collector.name,
      collectedAmount: (payment.collectedAmount || 0) + amount,
    } : {}),
    confirmedBy: user.id,
    confirmedAt: now,
    updatedAt: now,
    version: (payment.version || 0) + 1,
  };
  nextPayment.status = paymentStatus(nextPayment);
  const update = await db.collection<Payment>('payments').replaceOne(
    paymentStateFilter(payment),
    nextPayment,
    { session: mongoSession }
  );
  if (update.modifiedCount !== 1) {
    throw new FinanceError('Khoản thanh toán vừa được cập nhật, vui lòng thử lại', 409);
  }

  await db.collection('audit_logs').insertOne({
    id: `audit:${eventId}`,
    entityType: 'PAYMENT',
    entityId: payment.id,
    action,
    oldData: { paidAmount: payment.paidAmount, refundedAmount: payment.refundedAmount, status: payment.status },
    newData: {
      paidAmount: nextPayment.paidAmount,
      refundedAmount: nextPayment.refundedAmount,
      status: nextPayment.status,
      collectedByUserId: collector?.id,
    },
    userId: user.id,
    userName: user.name,
    requestId,
    createdAt: now,
  }, { session: mongoSession });
  return nextPayment;
}

export async function applyPaymentAction(
  paymentId: string,
  action: 'CONFIRM' | 'REFUND',
  amount: number,
  method: PaymentMethod,
  reference: string | undefined,
  user: AuthSessionUser,
  requestId: string = crypto.randomUUID(),
  collectedByUserId?: string
): Promise<Payment> {
  return withTransaction((db, mongoSession) => applyPaymentStep(db, mongoSession, {
    paymentId, action, amount, method, reference, collectedByUserId,
    eventId: `payment-event:${crypto.randomUUID()}`,
  }, user, requestId));
}

export async function collectPayerGroup(
  sessionId: string,
  input: {
    payments: Array<{ paymentId: string; version: number }>;
    method: PaymentMethod;
    collectedByUserId?: string;
    reference?: string;
  },
  user: AuthSessionUser,
  requestId: string
): Promise<{ payments: Payment[]; idempotent: boolean }> {
  return withTransaction(async (db, mongoSession) => {
    const ids = input.payments.map((item) => item.paymentId);
    const eventId = (paymentId: string) => `payment-event:collect:${sessionId}:${requestId}:${paymentId}`;
    const current = await db.collection<Payment>('payments')
      .find({ id: { $in: ids } }, { session: mongoSession, projection: { _id: 0 } }).toArray();
    if (new Set(ids).size !== ids.length || current.length !== ids.length
      || current.some((payment) => payment.sessionId !== sessionId || payment.direction !== 'RECEIVABLE')) {
      throw new FinanceError('Không tìm thấy khoản thanh toán', 404);
    }
    const done = await db.collection<PaymentEvent>('payment_events')
      .find({ id: { $in: ids.map(eventId) } }, { session: mongoSession }).toArray();
    if (done.length > 0) return { payments: current, idempotent: true };

    const session = await db.collection<Session>('sessions').findOne({ id: sessionId }, { session: mongoSession });
    const groups = new Set(current.map((payment) => {
      const participant = session?.participants.find((item) => item.id === payment.participantId);
      return participant ? payerKey(participant) : payment.id;
    }));
    if (groups.size !== 1) throw new FinanceError('Dữ liệu không hợp lệ', 400, 'NOT_ONE_PAYER_GROUP');

    const results: Payment[] = [];
    for (const item of input.payments) {
      const payment = current.find((candidate) => candidate.id === item.paymentId)!;
      if ((payment.version || 0) !== item.version) {
        throw new FinanceError('Khoản thanh toán vừa được cập nhật, vui lòng thử lại', 409);
      }
      const amount = paymentOutstanding(payment);
      if (amount <= 0) {
        results.push(payment);
        continue;
      }
      results.push(await applyPaymentStep(db, mongoSession, {
        paymentId: payment.id,
        action: 'CONFIRM',
        amount,
        method: input.method,
        reference: input.reference,
        collectedByUserId: input.collectedByUserId === payment.payerId ? undefined : input.collectedByUserId,
        eventId: eventId(payment.id),
      }, user, requestId));
    }
    return { payments: results, idempotent: false };
  }, ['payments']);
}

export async function cancelCollection(
  paymentId: string,
  user: AuthSessionUser,
  requestId: string
): Promise<Payment> {
  return withTransaction(async (db, mongoSession) => {
    const payments = db.collection<Payment>('payments');
    const collection = await loadPayment(db, paymentId, mongoSession);
    if (!collection.sourcePaymentId || netPaid(collection) > 0) {
      throw new FinanceError('Hành động không hợp lệ', 409, 'NOT_A_PENDING_COLLECTION');
    }
    const source = await payments.findOne(
      { id: collection.sourcePaymentId }, { session: mongoSession, projection: { _id: 0 } }
    );
    if (!source) throw new FinanceError('Không tìm thấy khoản thanh toán', 404);
    const amount = collection.expectedAmount;
    const now = new Date().toISOString();
    if (source.status !== 'CANCELLED') await updateQuarterMemberFee(db, source, -amount, mongoSession);
    await updateParticipantTotals(db, source, -amount, mongoSession);
    const nextSource: Payment = {
      ...source,
      paidAmount: Math.max(0, (source.paidAmount || 0) - amount),
      refundedAmount: source.refundedAmount || 0,
      collectedAmount: Math.max(0, (source.collectedAmount || 0) - amount),
      updatedAt: now,
      version: (source.version || 0) + 1,
    };
    if (!nextSource.collectedAmount) {
      delete nextSource.collectedByUserId;
      delete nextSource.collectedByName;
    }
    nextSource.status = paymentStatus(nextSource);
    await payments.replaceOne(paymentStateFilter(source), nextSource, { session: mongoSession });
    const cancelled: Payment = {
      ...collection, status: 'CANCELLED', cancelledAt: now, updatedAt: now, version: (collection.version || 0) + 1,
    };
    await payments.replaceOne(paymentStateFilter(collection), cancelled, { session: mongoSession });
    await writeAudit(db, mongoSession, user, requestId, {
      entityType: 'PAYMENT', entityId: paymentId, action: 'CANCEL_COLLECTION',
      oldData: { collection, source }, newData: { collection: cancelled, source: nextSource },
    });
    return cancelled;
  }, ['payments']);
}

export async function setPaymentPayer(
  paymentId: string,
  paidByParticipantId: string | null,
  user: AuthSessionUser,
  requestId: string
): Promise<Payment> {
  return withTransaction(async (db, mongoSession) => {
    const payment = await loadPayment(db, paymentId, mongoSession);
    if (payment.direction !== 'RECEIVABLE' || !payment.sessionId || !payment.participantId
      || paymentOutstanding(payment) <= 0) {
      throw new FinanceError('Hành động không hợp lệ', 409, 'PAYMENT_NOT_OPEN');
    }
    const sessions = db.collection<Session>('sessions');
    const session = await sessions.findOne({ id: payment.sessionId }, { session: mongoSession });
    if (!session) throw new FinanceError('Không tìm thấy buổi đánh của khoản thanh toán', 409);
    const result = applyPayerChanges(session.participants, [
      { participantId: payment.participantId, paidByParticipantId },
    ]);
    if (result.error) throw new FinanceError('Dữ liệu không hợp lệ', 400, result.error);
    const now = new Date().toISOString();
    const updated = await sessions.updateOne(
      sessionVersionFilter(session),
      { $set: { participants: result.participants, version: (session.version || 0) + 1, updatedAt: now } },
      { session: mongoSession }
    );
    if (updated.modifiedCount !== 1) throw new FinanceError('Buổi đánh vừa được cập nhật, vui lòng thử lại', 409);
    const payer = result.participants.find((item) => item.id === paidByParticipantId);
    const next: Payment = { ...payment, updatedAt: now, version: (payment.version || 0) + 1 };
    delete next.paidById;
    delete next.paidByName;
    if (payer) {
      next.paidById = payer.userId || payer.id;
      next.paidByName = payer.userName;
    }
    await db.collection<Payment>('payments').replaceOne(
      paymentStateFilter(payment), next, { session: mongoSession }
    );
    await writeAudit(db, mongoSession, user, requestId, {
      entityType: 'PAYMENT', entityId: paymentId, action: 'SET_PAYER',
      oldData: { paidById: payment.paidById }, newData: { paidById: next.paidById },
    });
    return next;
  });
}

export async function createAdjustment(
  quarterId: string,
  amount: number,
  direction: TreasuryDirection,
  description: string,
  user: AuthSessionUser,
  requestId = crypto.randomUUID()
): Promise<TreasuryEntry> {
  const client = await getMongoClient();
  const db = client.db(process.env.MONGO_DB_DATABASE || 'badminton_db');
  await ensureOperationalIndexes(db);
  const mongoSession = client.startSession();
  const entry: TreasuryEntry = {
    id: `treasury:adjustment:${crypto.randomUUID()}`,
    quarterId,
    type: 'ADJUSTMENT',
    amount,
    direction,
    status: 'POSTED',
    description,
    createdByUserId: user.id,
    createdByName: user.name,
    createdAt: new Date().toISOString(),
  };
  try {
    await mongoSession.withTransaction(async () => {
      assertQuarterOpen(await touchQuarter(db, mongoSession, quarterId));
      await db.collection<TreasuryEntry>('treasury').insertOne(entry, { session: mongoSession });
      await db.collection('audit_logs').insertOne({
        id: `audit:${entry.id}`,
        entityType: 'TREASURY_ENTRY',
        entityId: entry.id,
        action: 'ADJUSTMENT',
        newData: entry,
        userId: user.id,
        userName: user.name,
        requestId,
        createdAt: entry.createdAt,
      }, { session: mongoSession });
    });
  } finally {
    await mongoSession.endSession();
  }
  return entry;
}

export async function reverseTreasuryEntry(
  entryId: string,
  description: string,
  user: AuthSessionUser,
  requestId = crypto.randomUUID()
): Promise<TreasuryEntry> {
  const client = await getMongoClient();
  const db = client.db(process.env.MONGO_DB_DATABASE || 'badminton_db');
  await ensureOperationalIndexes(db);
  const mongoSession = client.startSession();
  let reversal: TreasuryEntry | undefined;
  try {
    await mongoSession.withTransaction(async () => {
      const original = await db.collection<TreasuryEntry>('treasury').findOne(
        { id: entryId, status: 'POSTED' },
        { session: mongoSession }
      );
      if (!original) throw new FinanceError('Bút toán không tồn tại hoặc đã được đảo', 409);
      const blockCode = reversalBlockCode(original);
      if (blockCode) throw new FinanceError('Bút toán không tồn tại hoặc đã được đảo', 409, blockCode);
      const existingReversal = await db.collection<TreasuryEntry>('treasury').findOne(
        { reversesEntryId: original.id, status: 'POSTED' },
        { session: mongoSession }
      );
      if (existingReversal) throw new FinanceError('Bút toán đã được đảo trước đó', 409);
      assertQuarterOpen(await touchQuarter(db, mongoSession, original.quarterId));
      const now = new Date().toISOString();
      const originalData = { ...original } as TreasuryEntry & { _id?: unknown };
      delete originalData._id;
      reversal = {
        ...originalData,
        id: `treasury:reversal:${crypto.randomUUID()}`,
        type: 'REVERSAL',
        direction: original.direction === 'IN' ? 'OUT' : 'IN',
        status: 'POSTED',
        reversesEntryId: original.id,
        description,
        createdByUserId: user.id,
        createdByName: user.name,
        createdAt: now,
      } as TreasuryEntry;
      await db.collection<TreasuryEntry>('treasury').insertOne(reversal, { session: mongoSession });
      await db.collection('audit_logs').insertOne({
        id: `audit:${reversal.id}`,
        entityType: 'TREASURY_ENTRY',
        entityId: original.id,
        action: 'REVERSE',
        oldData: originalData,
        newData: reversal,
        userId: user.id,
        userName: user.name,
        requestId,
        createdAt: now,
      }, { session: mongoSession });
    });
  } finally {
    await mongoSession.endSession();
  }
  if (!reversal) throw new FinanceError('Không thể đảo bút toán', 500);
  return reversal;
}
