import bcrypt from 'bcryptjs';
import type { ClientSession, Db } from 'mongodb';
import type { AuthSessionUser } from './auth';
import { writeAudit } from './audit';
import { pendingCollected } from './collection';
import { getDb } from './db';
import { paymentOutstanding } from './payment-math';
import { canCreateUser, canViewPersonal, publicUser } from './policy';
import { buildQuarterFeePayment, isQuarterFeePayment, memberFeeStatus, planFeeChange } from './quarter-fee';
import { todayInVietnam } from './schedule-dates';
import { assertQuarterOpen, ServiceError, touchQuarter, withTransaction } from './service';
import { updateOpenSessions, withMember, withoutMember } from './session-members';
import { assertAdminPhoneAllowed, DEFAULT_PASSWORD, profileChanges, saveProfile, type ProfileInput } from './user-service';
import type { Payment, Quarter, QuarterMember, Session, TreasuryEntry, User } from './types';

type FeeInput = { fixedCourtFee?: number; paidAmount?: number; notes?: string };
type MemberInput = ProfileInput & FeeInput;
type JoinInput = FeeInput & { userId: string };
type NewMemberInput = MemberInput & { name: string; phone: string };

const memberNotFound = () => new ServiceError('Không tìm thấy thành viên trong quý', 404);

function isSelf(member: QuarterMember, actor: AuthSessionUser) {
  return member.userId === actor.id || Boolean(actor.phone && member.userPhone === actor.phone);
}

async function syncQuarterFee(
  db: Db,
  mongoSession: ClientSession,
  quarter: Quarter,
  member: QuarterMember,
  delta: number,
  actor: AuthSessionUser
) {
  const payments = db.collection<Payment>('payments');
  const own = (await payments.find(
    { quarterId: quarter.id, payerId: member.userId, status: { $ne: 'CANCELLED' } },
    { session: mongoSession, projection: { _id: 0 } }
  ).toArray()).filter(isQuarterFeePayment);
  if (delta < 0 && own.length > 0) {
    const collections = await payments.find(
      { sourcePaymentId: { $in: own.map((payment) => payment.id) } }, { session: mongoSession }
    ).toArray();
    if (pendingCollected(collections) > 0) {
      throw new ServiceError('Còn tiền thu hộ chưa nộp', 409, 'COLLECTION_PENDING');
    }
  }
  const { updated, createAmount } = planFeeChange(own, delta, member.fixedCourtFee);
  const now = new Date().toISOString();
  for (const payment of updated) {
    await payments.replaceOne(
      { id: payment.id },
      { ...payment, updatedAt: now, version: (payment.version || 0) + 1 },
      { session: mongoSession }
    );
  }
  let paymentId = updated[0]?.id;
  if (createAmount > 0) {
    const payment = buildQuarterFeePayment({
      id: `pay-qfee-${crypto.randomUUID()}`,
      quarterId: quarter.id,
      quarterMemberId: member.id,
      userId: member.userId,
      userName: member.userName,
      fixedCourtFee: member.fixedCourtFee,
      amount: createAmount,
      confirmedBy: actor.id,
      now,
    });
    await payments.insertOne(payment, { session: mongoSession });
    paymentId = payment.id;
  }
  if (delta === 0) return;
  const entry: TreasuryEntry = {
    id: `tr-qfee-${crypto.randomUUID()}`,
    quarterId: quarter.id,
    ...(paymentId ? { paymentId } : {}),
    type: 'QUARTER_FEE',
    direction: delta > 0 ? 'IN' : 'OUT',
    amount: Math.abs(delta),
    status: 'POSTED',
    description: delta > 0
      ? `Tiền sân quý ${quarter.name} từ ${member.userName}`
      : `Hoàn tiền cho ${member.userName}`,
    createdByUserId: actor.id,
    createdByName: actor.name,
    createdAt: now,
  };
  await db.collection<TreasuryEntry>('treasury').insertOne(entry, { session: mongoSession });
}

export async function addMember(
  quarterId: string,
  request: JoinInput | NewMemberInput,
  actor: AuthSessionUser,
  requestId: string
) {
  const password = await bcrypt.hash(DEFAULT_PASSWORD, 10);
  return withTransaction(async (db, mongoSession) => {
    const quarter = await touchQuarter(db, mongoSession, quarterId);
    const users = db.collection<User>('users');
    const members = db.collection<QuarterMember>('quarter_members');
    const joining = 'userId' in request;
    const existingUser = await users.findOne(
      joining ? { id: request.userId, isActive: true } : { phone: request.phone }, { session: mongoSession }
    );
    if (joining && !existingUser) throw memberNotFound();
    const input: NewMemberInput = joining
      ? { ...request, name: existingUser!.name, phone: existingUser!.phone }
      : request;
    const userId = existingUser?.id || `u-${crypto.randomUUID()}`;
    const existing = await members.findOne({ quarterId, userId }, { session: mongoSession });
    if (existing?.isActive) {
      throw new ServiceError('Thành viên này đã có trong danh sách quý hiện tại', 409);
    }
    const paidNow = input.paidAmount || 0;
    if (paidNow > 0) assertQuarterOpen(quarter);
    const now = new Date().toISOString();
    const profile: ProfileInput = {
      name: input.name,
      gender: input.gender,
      bankName: input.bankName || undefined,
      bankAccount: input.bankAccount || undefined,
    };
    if (existingUser) {
      if (!joining) await saveProfile(db, mongoSession, existingUser, profileChanges(existingUser, profile), actor);
    } else {
      if (!canCreateUser(actor, 'USER')) throw new ServiceError('Bạn không có quyền thực hiện thao tác này', 403, 'FORBIDDEN');
      assertAdminPhoneAllowed(input.phone, actor);
      await users.insertOne({
        id: userId,
        name: input.name,
        phone: input.phone,
        password,
        role: 'USER',
        ...(input.gender ? { gender: input.gender } : {}),
        bankName: profile.bankName,
        bankAccount: profile.bankAccount,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      }, { session: mongoSession });
    }

    const fixedCourtFee = input.fixedCourtFee || 0;
    const paidAmount = (existing?.paidAmount || 0) + paidNow;
    const member: QuarterMember = {
      id: existing?.id || `qm-${crypto.randomUUID()}`,
      quarterId,
      userId,
      userName: input.name,
      userPhone: input.phone,
      fixedCourtFee,
      paidAmount,
      paymentStatus: memberFeeStatus(paidAmount, fixedCourtFee),
      joinedDate: existing?.joinedDate || todayInVietnam(),
      refundAmount: existing?.refundAmount || 0,
      isActive: true,
      notes: input.notes || existing?.notes || '',
    };
    if (existing) {
      await members.replaceOne({ id: member.id }, member, { session: mongoSession });
    } else {
      await members.insertOne({ ...member }, { session: mongoSession });
    }
    if (paidNow > 0 || existing) await syncQuarterFee(db, mongoSession, quarter, member, paidNow, actor);
    const gender = input.gender || existingUser?.gender;
    const sessionIds = await updateOpenSessions(
      db, mongoSession, { quarterId, upcomingOnly: true }, (session) => withMember(session, member, gender)
    );
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'QUARTER_MEMBER', entityId: member.id, action: 'CREATE',
      oldData: existing, newData: { ...member, sessionIds },
      reason: `Thêm thành viên ${input.name} vào ${quarter.name}`,
    });
    return member;
  }, ['users']);
}

export async function updateMember(id: string, input: MemberInput, actor: AuthSessionUser, requestId: string) {
  return withTransaction(async (db, mongoSession) => {
    const members = db.collection<QuarterMember>('quarter_members');
    const current = await members.findOne({ id }, { session: mongoSession, projection: { _id: 0 } });
    if (!current) throw memberNotFound();
    if (isSelf(current, actor)) {
      throw new ServiceError('Tài khoản đang đăng nhập không thể sửa chính nó', 403);
    }
    const next: QuarterMember = {
      ...current,
      userName: input.name ?? current.userName,
      userPhone: input.phone ?? current.userPhone,
      fixedCourtFee: input.fixedCourtFee ?? current.fixedCourtFee,
      paidAmount: input.paidAmount ?? current.paidAmount,
      notes: input.notes ?? current.notes,
    };
    next.paymentStatus = memberFeeStatus(next.paidAmount, next.fixedCourtFee);
    const delta = next.paidAmount - (current.paidAmount || 0);
    const feeChanged = next.fixedCourtFee !== current.fixedCourtFee;

    if (current.userId) {
      const user = await db.collection<User>('users').findOne({ id: current.userId }, { session: mongoSession });
      if (user) await saveProfile(db, mongoSession, user, profileChanges(user, input), actor);
    }
    if (delta !== 0 || feeChanged) {
      const quarter = await touchQuarter(db, mongoSession, current.quarterId);
      assertQuarterOpen(quarter);
      await syncQuarterFee(db, mongoSession, quarter, next, delta, actor);
    }
    await members.replaceOne({ id }, next, { session: mongoSession });
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'QUARTER_MEMBER', entityId: id, action: 'UPDATE', oldData: current, newData: next,
      reason: `Cập nhật thông tin thành viên ${current.userName}`,
    });
    return next;
  }, ['users']);
}

export async function removeMember(id: string, actor: AuthSessionUser, requestId: string) {
  await withTransaction(async (db, mongoSession) => {
    const members = db.collection<QuarterMember>('quarter_members');
    const current = await members.findOne({ id }, { session: mongoSession, projection: { _id: 0 } });
    if (!current) throw memberNotFound();
    if (isSelf(current, actor)) {
      throw new ServiceError('Tài khoản đang đăng nhập không thể xóa chính nó', 403);
    }
    const update = { isActive: false, leftDate: todayInVietnam() };
    await members.updateOne({ id }, { $set: update }, { session: mongoSession });
    const sessionIds = await updateOpenSessions(
      db, mongoSession, { quarterId: current.quarterId, upcomingOnly: true },
      (session) => withoutMember(session, current.userId)
    );
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'QUARTER_MEMBER', entityId: id, action: 'DELETE', oldData: current, newData: { ...update, sessionIds },
      reason: `Xóa thành viên ${current.userName} khỏi quý ${current.quarterId}`,
    });
  });
}

export async function getMemberDetail(id: string, actor: AuthSessionUser) {
  const db = await getDb();
  const members = db.collection<QuarterMember>('quarter_members');
  const member = await members.findOne({ id }, { projection: { _id: 0 } });
  if (!member) throw memberNotFound();
  if (!canViewPersonal(actor, member.userId)) throw new ServiceError('Bạn không có quyền thực hiện thao tác này', 403, 'FORBIDDEN');
  const [user, memberships, payments, sessions] = await Promise.all([
    db.collection<User>('users').findOne({ id: member.userId }),
    members.find({ userId: member.userId }, { projection: { _id: 0 } }).toArray(),
    db.collection<Payment>('payments').find({ payerId: member.userId }, { projection: { _id: 0 } })
      .sort({ createdAt: -1 }).toArray(),
    db.collection<Session>('sessions').find({ 'participants.userId': member.userId })
      .sort({ sessionDate: -1 }).toArray(),
  ]);
  const quarters = await db.collection<Quarter>('quarters')
    .find({ id: { $in: memberships.map((item) => item.quarterId) } }).toArray();
  const names = new Map(quarters.map((quarter) => [quarter.id, quarter.name]));
  const outstanding = (direction: Payment['direction']) => payments
    .filter((payment) => payment.direction === direction)
    .reduce((sum, payment) => sum + paymentOutstanding(payment), 0);
  return {
    member,
    user: user ? publicUser(user) : null,
    quarters: memberships.map((item) => ({ ...item, quarterName: names.get(item.quarterId) })),
    payments: payments.map((payment) => ({ ...payment, outstandingAmount: paymentOutstanding(payment) })),
    attendance: sessions.map((session) => {
      const participant = session.participants.find((item) => item.userId === member.userId)!;
      return {
        sessionId: session.id,
        sessionCode: session.sessionCode,
        sessionDate: session.sessionDate,
        quarterId: session.quarterId,
        sessionStatus: session.status,
        attendanceStatus: participant.attendanceStatus,
        courtFeeShare: participant.courtFeeShare,
        totalCost: participant.totalCost,
      };
    }),
    totals: { receivable: outstanding('RECEIVABLE'), payable: outstanding('PAYABLE') },
  };
}
