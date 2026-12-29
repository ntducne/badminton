import { DEFAULT_GUEST_FEMALE_SURCHARGE, DEFAULT_GUEST_SURCHARGE } from './calculations';
import type { ClientSession, Db } from 'mongodb';
import type { AuthSessionUser } from './auth';
import { writeAudit } from './audit';
import { getDb } from './db';
import { canViewPersonal } from './policy';
import { carryOverPayment } from './quarter-maths';
import { todayInVietnam } from './schedule-dates';
import { assertQuarterOpen, ServiceError, touchQuarter, withTransaction } from './service';
import type {
  CourtRental, Payment, Quarter, QuarterCarryOver, QuarterMember, QuarterRow, SchedulePlan, Session,
} from './types';

export type CreateQuarterInput = {
  year: number;
  quarterNumber: number;
  name?: string;
  startDate?: string;
  endDate?: string;
  startingBalance?: number;
  copyMembersFromQuarterId?: string;
};

export function quarterBounds(year: number, quarterNumber: number) {
  const month = (value: number) => String(value).padStart(2, '0');
  const lastDay = new Date(Date.UTC(year, quarterNumber * 3, 0)).getUTCDate();
  return {
    startDate: `${year}-${month((quarterNumber - 1) * 3 + 1)}-01`,
    endDate: `${year}-${month(quarterNumber * 3)}-${lastDay}`,
  };
}

async function transferCarryOvers(db: Db, mongoSession: ClientSession, quarterId: string) {
  const rows = db.collection<QuarterCarryOver>('quarter_balance_carryovers');
  const pending = await rows.find({ status: 'PENDING_TRANSFER' }, { session: mongoSession }).toArray();
  const now = new Date().toISOString();
  for (const row of pending) {
    const payment = carryOverPayment(row, quarterId, now);
    await db.collection<Payment>('payments').insertOne(payment, { session: mongoSession });
    await rows.updateOne(
      { id: row.id },
      { $set: { status: 'TRANSFERRED', targetQuarterId: quarterId, paymentId: payment.id } },
      { session: mongoSession }
    );
  }
  return pending.length;
}

async function countByQuarter(db: Db, collection: string, match: Record<string, unknown>) {
  const rows = await db.collection(collection)
    .aggregate<{ _id: string; count: number }>([{ $match: match }, { $group: { _id: '$quarterId', count: { $sum: 1 } } }])
    .toArray();
  return new Map(rows.map((row) => [row._id, row.count]));
}

export async function listQuarters(): Promise<QuarterRow[]> {
  const db = await getDb();
  const [quarters, sessions, members] = await Promise.all([
    db.collection<Quarter>('quarters')
      .find({}, { projection: { _id: 0 } }).sort({ year: -1, quarterNumber: -1 }).toArray(),
    countByQuarter(db, 'sessions', { status: { $ne: 'CANCELLED' } }),
    countByQuarter(db, 'quarter_members', { isActive: true }),
  ]);
  return quarters.map((quarter) => ({
    ...quarter,
    sessionCount: sessions.get(quarter.id) ?? 0,
    memberCount: members.get(quarter.id) ?? 0,
  }));
}

export async function createQuarter(input: CreateQuarterInput, actor: AuthSessionUser, requestId: string) {
  return withTransaction(async (db, mongoSession) => {
    const quarters = db.collection<Quarter>('quarters');
    const members = db.collection<QuarterMember>('quarter_members');
    if (await quarters.findOne({ year: input.year, quarterNumber: input.quarterNumber }, { session: mongoSession })) {
      throw new ServiceError('Quý này đã tồn tại', 409, 'QUARTER_EXISTS');
    }
    const bounds = quarterBounds(input.year, input.quarterNumber);
    const startDate = input.startDate || bounds.startDate;
    const endDate = input.endDate || bounds.endDate;
    if (endDate < startDate) throw new ServiceError('Ngày kết thúc phải sau ngày bắt đầu', 400, 'INVALID_DATE_RANGE');
    const active = await quarters.findOne({ status: 'ACTIVE' }, { session: mongoSession });
    const source = input.copyMembersFromQuarterId
      ? await touchQuarter(db, mongoSession, input.copyMembersFromQuarterId)
      : null;
    const quarter: Quarter = {
      id: `q-${input.year}-${input.quarterNumber}-${crypto.randomUUID().slice(0, 8)}`,
      name: input.name || `Quý ${input.quarterNumber}/${input.year}`,
      year: input.year,
      quarterNumber: input.quarterNumber,
      startDate,
      endDate,
      status: active ? 'PLANNING' : 'ACTIVE',
      version: 0,
      settlementVersion: 0,
      roundingUnit: source?.roundingUnit ?? 1000,
      absenceDeadlineHours: source?.absenceDeadlineHours ?? 6,
      cancellationFeePolicy: source?.cancellationFeePolicy ?? 'NONE',
      balanceCarryPolicy: source?.balanceCarryPolicy ?? 'SETTLE_NOW',
      defaultGuestSurcharge: source?.defaultGuestSurcharge ?? DEFAULT_GUEST_SURCHARGE,
      defaultGuestFemaleSurcharge: source?.defaultGuestFemaleSurcharge ?? DEFAULT_GUEST_FEMALE_SURCHARGE,
      defaultTargetPlayers: source?.defaultTargetPlayers ?? 8,
      maleSurcharge: source?.maleSurcharge ?? 10000,
      startingBalance: input.startingBalance ?? 0,
      currentBalance: 0,
      autoTransferBalance: true,
      daysOff: [],
      createdAt: new Date().toISOString(),
    };
    await quarters.insertOne({ ...quarter }, { session: mongoSession });

    let copiedMembers = 0;
    if (source) {
      const copies = (await members.find({ quarterId: source.id, isActive: true }, { session: mongoSession }).toArray())
        .map((member): QuarterMember => ({
          id: `qm-${crypto.randomUUID()}`,
          quarterId: quarter.id,
          userId: member.userId,
          userName: member.userName,
          userPhone: member.userPhone,
          fixedCourtFee: member.fixedCourtFee,
          paidAmount: 0,
          paymentStatus: 'UNPAID',
          joinedDate: startDate,
          refundAmount: 0,
          isActive: true,
        }));
      if (copies.length > 0) await members.insertMany(copies, { session: mongoSession });
      copiedMembers = copies.length;
    }
    if (quarter.status === 'ACTIVE') await transferCarryOvers(db, mongoSession, quarter.id);
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'QUARTER', entityId: quarter.id, action: 'CREATE', newData: { quarter, copiedMembers },
    });
    return { quarter, copiedMembers };
  }, ['quarters']);
}

export async function activateQuarter(id: string, actor: AuthSessionUser, requestId: string) {
  return withTransaction(async (db, mongoSession) => {
    const quarters = db.collection<Quarter>('quarters');
    const quarter = await touchQuarter(db, mongoSession, id);
    if (quarter.status !== 'PLANNING') {
      throw new ServiceError('Hành động không hợp lệ', 409, 'QUARTER_NOT_PLANNING');
    }
    if (await quarters.findOne({ status: 'ACTIVE' }, { session: mongoSession })) {
      throw new ServiceError('Đang có quý khác hoạt động', 409, 'ANOTHER_QUARTER_ACTIVE');
    }
    const version = (quarter.version || 0) + 1;
    await quarters.updateOne({ id }, { $set: { status: 'ACTIVE', version } }, { session: mongoSession });
    const transferred = await transferCarryOvers(db, mongoSession, id);
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'QUARTER', entityId: id, action: 'ACTIVATE',
      oldData: { status: quarter.status }, newData: { status: 'ACTIVE', version, transferred },
    });
    return { quarter: { ...quarter, status: 'ACTIVE' as const, version }, transferredCarryOvers: transferred };
  }, ['quarters']);
}

export async function updateQuarter(
  id: string,
  version: number,
  changes: Partial<Quarter>,
  actor: AuthSessionUser,
  requestId: string
) {
  return withTransaction(async (db, mongoSession) => {
    const current = await touchQuarter(db, mongoSession, id);
    if (current.status !== 'PLANNING' && current.status !== 'ACTIVE') assertQuarterOpen(current);
    if ((current.version || 0) !== version) throw new ServiceError('Quý vừa được người khác cập nhật', 409);
    const start = changes.startDate || current.startDate;
    const end = changes.endDate || current.endDate;
    if (end < start) throw new ServiceError('Ngày kết thúc phải sau ngày bắt đầu', 400, 'INVALID_DATE_RANGE');
    const next = {
      ...changes,
      ...(changes.daysOff ? { daysOff: [...new Set(changes.daysOff)].sort() } : {}),
      version: version + 1,
    };
    await db.collection<Quarter>('quarters').updateOne({ id }, { $set: next }, { session: mongoSession });
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'QUARTER', entityId: id, action: 'UPDATE_CONFIG',
      oldData: { version, config: current }, newData: { version: next.version, config: changes },
    });
    return { ...current, ...next };
  }, ['quarters']);
}

export async function deleteQuarter(id: string, actor: AuthSessionUser, requestId: string) {
  await withTransaction(async (db, mongoSession) => {
    const quarter = await touchQuarter(db, mongoSession, id);
    if (quarter.status !== 'PLANNING') throw new ServiceError('Hành động không hợp lệ', 409, 'QUARTER_NOT_PLANNING');
    for (const name of ['sessions', 'payments', 'treasury', 'court_rentals', 'general_expenses']) {
      if (await db.collection(name).findOne({ quarterId: id }, { session: mongoSession })) {
        throw new ServiceError('Quý đã có dữ liệu, không thể xóa', 409, 'QUARTER_IN_USE');
      }
    }
    await db.collection('quarter_members').deleteMany({ quarterId: id }, { session: mongoSession });
    await db.collection('schedules').deleteMany({ quarterId: id }, { session: mongoSession });
    await db.collection('quarters').deleteOne({ id }, { session: mongoSession });
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'QUARTER', entityId: id, action: 'DELETE', oldData: quarter,
    });
  }, ['quarters']);
}

export async function getQuarterDetail(id: string, actor: AuthSessionUser) {
  const db = await getDb();
  const quarter = await db.collection<Quarter>('quarters').findOne({ id }, { projection: { _id: 0 } });
  if (!quarter) throw new ServiceError('Không tìm thấy quý', 404);
  const [schedules, members, sessions, rentals] = await Promise.all([
    db.collection<SchedulePlan>('schedules').find({ quarterId: id }, { projection: { _id: 0 } }).toArray(),
    db.collection<QuarterMember>('quarter_members').find({ quarterId: id }, { projection: { _id: 0 } }).toArray(),
    db.collection<Session>('sessions').find({ quarterId: id }).toArray(),
    db.collection<CourtRental>('court_rentals').find({ quarterId: id, status: 'ACTIVE' }).toArray(),
  ]);
  const byStatus: Partial<Record<Session['status'], number>> = {};
  for (const session of sessions) byStatus[session.status] = (byStatus[session.status] || 0) + 1;
  const planned = sessions.filter((session) => session.status !== 'CANCELLED')
    .reduce((sum, session) => sum + (session.totalCourtFee || 0), 0);
  const rentRecorded = rentals.reduce((sum, rental) => sum + rental.amount, 0);
  return {
    quarter,
    config: {
      absenceDeadlineHours: quarter.absenceDeadlineHours ?? 6,
      defaultGuestSurcharge: quarter.defaultGuestSurcharge,
      defaultGuestFemaleSurcharge: quarter.defaultGuestFemaleSurcharge ?? DEFAULT_GUEST_FEMALE_SURCHARGE,
      defaultTargetPlayers: quarter.defaultTargetPlayers,
      roundingUnit: quarter.roundingUnit || 1000,
      cancellationFeePolicy: quarter.cancellationFeePolicy || 'NONE',
      maleSurcharge: quarter.maleSurcharge ?? 10000,
      memberJoinPolicy: quarter.memberJoinPolicy || 'PRORATED_BY_SESSION',
      balanceCarryPolicy: quarter.balanceCarryPolicy || 'SETTLE_NOW',
    },
    daysOff: quarter.daysOff || [],
    schedules,
    members: members.map((member) => {
      const own = canViewPersonal(actor, member.userId);
      return {
        id: member.id,
        userId: member.userId,
        userName: member.userName,
        isActive: member.isActive,
        joinedDate: member.joinedDate,
        leftDate: member.leftDate,
        fixedCourtFee: own ? member.fixedCourtFee : null,
        feePaid: own ? member.paidAmount || 0 : null,
        feeDue: own ? Math.max(0, (member.fixedCourtFee || 0) - (member.paidAmount || 0)) : null,
        paymentStatus: own ? member.paymentStatus : null,
      };
    }),
    sessionsSummary: {
      total: sessions.length,
      byStatus,
      nextSessionDate: sessions.filter((session) => session.status === 'OPEN' && session.sessionDate >= todayInVietnam())
        .map((session) => session.sessionDate).sort()[0] ?? null,
    },
    courtCost: { planned, rentRecorded, difference: rentRecorded - planned },
  };
}
