import { DEFAULT_GUEST_FEMALE_SURCHARGE, DEFAULT_GUEST_SURCHARGE } from './calculations';
import type { ClientSession, Db } from 'mongodb';
import type { AuthSessionUser } from './auth';
import { writeAudit } from './audit';
import { checkIsBeforeDeadline } from './calculations';
import { applyPayerChanges, type PayerChange } from './payers';
import { isManager } from './policy';
import { assertQuarterOpen, ServiceError, touchQuarter, withTransaction } from './service';
import {
  buildSession, courtNames, newParticipant, nextSessionCode, withCalculation,
} from './session-builder';
import {
  applyAdvances, computeSessionTotals, findReferenceError, mergeCollections, removePerson, type CollectionInput, type SessionCostUpdate,
} from './session-inputs';
import { withPrepaidDefaults } from './prepaid';
import { isSessionFinanciallyLocked, isSessionMutable, sessionVersionFilter } from './session-state';
import { clashes } from './schedule-dates';
import type {
  AttendanceStatus, Gender, Quarter, QuarterMember, Session, SessionPricing, ShuttlecockBatch, User, Venue,
} from './types';

export type CreateSessionInput = {
  quarterId?: string;
  venueId?: string;
  venueName?: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  targetPlayers?: number;
  guestSurcharge?: number;
  guestFemaleSurcharge?: number;
  hourlyRate?: number;
  courtNumbers?: string;
};

export type UpdateSessionInput = Partial<Pick<Session,
  'venueId' | 'venueName' | 'schedulePlanId' | 'sessionDate' | 'startTime' | 'endTime' | 'targetPlayers'
  | 'guestSurcharge' | 'guestFemaleSurcharge' | 'courts' | 'shuttleUsages' | 'expenses' | 'advances'>> & {
  drinks?: SessionCostUpdate['drinks'];
  pricing?: SessionPricing | null;
  payers?: PayerChange[];
  genders?: Array<{ participantId: string; gender: Gender }>;
  maleSurcharge?: number;
  prepaidPerMember?: number | null;
  collections?: CollectionInput[];
};

const sessionNotFound = () => new ServiceError('Không tìm thấy buổi đánh', 404);
const stale = () => new ServiceError('Buổi vừa được cập nhật, vui lòng tải lại', 409);

async function loadSession(db: Db, mongoSession: ClientSession, id: string) {
  const session = await db.collection<Session>('sessions')
    .findOne({ id }, { session: mongoSession, projection: { _id: 0 } });
  if (!session) throw sessionNotFound();
  return session;
}

async function saveSession(db: Db, mongoSession: ClientSession, previous: Session, next: Session) {
  const saved = { ...next, version: (previous.version || 0) + 1, updatedAt: new Date().toISOString() };
  const result = await db.collection<Session>('sessions').replaceOne(
    sessionVersionFilter(previous), saved, { session: mongoSession }
  );
  if (result.modifiedCount !== 1) throw stale();
  return saved;
}

function assertNoClash(sessions: Session[], slot: Parameters<typeof clashes>[1]) {
  const conflict = sessions.find((session) => clashes([session], slot));
  if (conflict) {
    throw new ServiceError(`Trùng lịch với buổi ${conflict.sessionCode} tại cùng địa điểm`, 409);
  }
}

export async function createSession(input: CreateSessionInput, actor: AuthSessionUser, requestId: string) {
  return withTransaction(async (db, mongoSession) => {
    const quarters = db.collection<Quarter>('quarters');
    const options = { session: mongoSession };
    const found = input.quarterId
      ? await quarters.findOne({ id: input.quarterId }, options)
      : await quarters.findOne({ status: 'ACTIVE' }, options)
        || await quarters.findOne({ status: 'PLANNING' }, { ...options, sort: { createdAt: -1 } })
        || await quarters.findOne({}, { ...options, sort: { createdAt: -1 } });
    const quarterId = found?.id || input.quarterId;
    if (!quarterId) throw new ServiceError('Chưa có quý hoạt động nào được cấu hình trong hệ thống', 400);
    const quarter = found ? await touchQuarter(db, mongoSession, found.id) : null;
    if (quarter) assertQuarterOpen(quarter);

    const venues = db.collection<Venue>('venues');
    const venue = input.venueId
      ? await venues.findOne({ id: input.venueId }, options)
      : input.venueName ? null : await venues.findOne({}, options);
    const venueId = input.venueId || venue?.id || 'venue-default';
    const venueName = input.venueName || venue?.name || 'Sân cầu lông';
    const sessions = db.collection<Session>('sessions');
    assertNoClash(
      await sessions.find({ sessionDate: input.sessionDate }, options).toArray(),
      { venueId, sessionDate: input.sessionDate, startTime: input.startTime, endTime: input.endTime }
    );

    const members = await db.collection<QuarterMember>('quarter_members')
      .find({ quarterId, isActive: true }, options).toArray();
    const users = await db.collection<User>('users')
      .find({ id: { $in: members.map((member) => member.userId) } }, options).toArray();
    const codes = (await sessions.find({ quarterId }, options).toArray()).map((session) => session.sessionCode);
    const session = buildSession({
      quarterId,
      venueId,
      venueName,
      sessionCode: nextSessionCode(codes),
      sessionDate: input.sessionDate,
      startTime: input.startTime,
      endTime: input.endTime,
      targetPlayers: input.targetPlayers ?? quarter?.defaultTargetPlayers ?? (members.length || 8),
      guestSurcharge: input.guestSurcharge ?? quarter?.defaultGuestSurcharge ?? DEFAULT_GUEST_SURCHARGE,
      guestFemaleSurcharge: input.guestFemaleSurcharge
        ?? quarter?.defaultGuestFemaleSurcharge ?? DEFAULT_GUEST_FEMALE_SURCHARGE,
      hourlyRate: input.hourlyRate ?? venue?.defaultHourlyRate ?? 100000,
      courtNames: courtNames(input.courtNumbers || venue?.courts?.[0]?.courtNumber || 'Sân 1'),
      members,
      genders: new Map(users.map((user) => [user.id, user.gender])),
      maleSurcharge: quarter?.maleSurcharge,
    });
    await sessions.insertOne({ ...session }, options);
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'SESSION', entityId: session.id, action: 'CREATE',
      newData: { sessionCode: session.sessionCode, sessionDate: session.sessionDate, quarterId },
    });
    return session;
  }, ['sessions']);
}

export async function updateSession(
  id: string, input: UpdateSessionInput, actor: AuthSessionUser, requestId: string
) {
  return withTransaction(async (db, mongoSession) => {
    const options = { session: mongoSession };
    const existing = await loadSession(db, mongoSession, id);
    if (isSessionFinanciallyLocked(existing)) {
      throw new ServiceError('Buổi đã khóa hoặc quyết toán; hãy mở lại trước khi chỉnh sửa', 409);
    }
    const { pricing, payers, genders, prepaidPerMember, collections, ...rest } = input;
    const batches = await db.collection<ShuttlecockBatch>('shuttle_batches').find({}, options).toArray();
    const referenceError = findReferenceError(existing.participants, batches, rest);
    if (referenceError) throw new ServiceError('Dữ liệu không hợp lệ', 400, referenceError);
    const changes = computeSessionTotals(id, batches, rest);
    let merged: Session = { ...existing, ...changes };
    if (prepaidPerMember !== undefined && prepaidPerMember !== null) merged.prepaidPerMember = prepaidPerMember;
    if (prepaidPerMember === null) delete merged.prepaidPerMember;
    if (input.venueId && !input.venueName) {
      const venue = await db.collection<Venue>('venues').findOne({ id: input.venueId }, options);
      if (venue) merged.venueName = venue.name;
    }
    if (merged.endTime <= merged.startTime) throw new ServiceError('Giờ kết thúc phải sau giờ bắt đầu', 400);
    assertNoClash(
      await db.collection<Session>('sessions')
        .find({ sessionDate: merged.sessionDate, id: { $ne: id } }, options).toArray(),
      merged
    );

    if (pricing) merged.pricing = pricing;
    if (pricing === null) delete merged.pricing;
    if (changes.advances) merged.participants = applyAdvances(merged.participants, changes.advances);
    if (merged.pricing) {
      const missing = merged.participants.filter((item) => !item.gender && item.userId).map((item) => item.userId!);
      const users = await db.collection<User>('users').find({ id: { $in: missing } }, options).toArray();
      const known = new Map(users.map((user) => [user.id, user.gender]));
      merged.participants = merged.participants.map((item) => {
        const gender = item.gender || (item.userId ? known.get(item.userId) : undefined);
        return gender ? { ...item, gender } : item;
      });
    }
    if (genders) {
      const requested = new Map(genders.map((item) => [item.participantId, item.gender]));
      if ([...requested.keys()].some((key) => !merged.participants.some((item) => item.id === key))) {
        throw new ServiceError('Dữ liệu không hợp lệ', 400, 'PARTICIPANT_NOT_FOUND');
      }
      merged.participants = merged.participants.map((item) => (
        requested.has(item.id) ? { ...item, gender: requested.get(item.id) } : item
      ));
    }
    if (payers) {
      const result = applyPayerChanges(merged.participants, payers);
      if (result.error) throw new ServiceError('Dữ liệu không hợp lệ', 400, result.error);
      merged.participants = result.participants;
    }

    if (collections) {
      const collectors = await db.collection<User>('users').find(
        { id: { $in: collections.map((item) => item.collectedByUserId) }, isActive: true }, options
      ).toArray();
      const result = mergeCollections(
        merged.participants, existing.collections || [], collections,
        new Map(collectors.map((user) => [user.id, user.name]))
      );
      if (result.error) throw new ServiceError('Dữ liệu không hợp lệ', 400, result.error);
      merged.collections = result.collections;
    }

    merged = await withPrepaidDefaults(db, merged, mongoSession);
    const { session, calculation } = withCalculation(merged);
    const saved = await saveSession(db, mongoSession, existing, session);
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'SESSION', entityId: id, action: 'UPDATE',
      oldData: { version: existing.version || 0 },
      newData: { version: saved.version, fields: Object.keys(input) },
    });
    return { session: saved, calculation };
  }, ['sessions']);
}

export async function deleteSession(id: string, actor: AuthSessionUser, requestId: string) {
  await withTransaction(async (db, mongoSession) => {
    const session = await loadSession(db, mongoSession, id);
    let financial = session.isSettled || Boolean(session.collections?.length);
    for (const name of ['session_settlements', 'treasury', 'inventory_movements', 'payments']) {
      if (await db.collection(name).findOne({ sessionId: id }, { session: mongoSession })) financial = true;
    }
    if (financial) {
      throw new ServiceError('Không thể xóa buổi đã có giao dịch tài chính; hãy hủy buổi để giữ lịch sử', 409);
    }
    const result = await db.collection<Session>('sessions')
      .deleteOne(sessionVersionFilter(session), { session: mongoSession });
    if (result.deletedCount !== 1) throw stale();
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'SESSION', entityId: id, action: 'DELETE', oldData: session,
    });
  });
}

export async function addGuest(
  id: string,
  input: { name: string; phone?: string; gender: Gender; paidByParticipantId?: string },
  actor: AuthSessionUser,
  requestId: string
) {
  return withTransaction(async (db, mongoSession) => {
    const existing = await loadSession(db, mongoSession, id);
    if (!isSessionMutable(existing)) {
      throw new ServiceError('Buổi đã khóa hoặc quyết toán, không thể thêm guest', 409);
    }
    const name = input.name.toLocaleLowerCase('vi');
    if (existing.participants.some((item) => item.isGuest
      && (item.userName.toLocaleLowerCase('vi') === name || Boolean(input.phone && item.userPhone === input.phone)))) {
      throw new ServiceError('Guest đã tồn tại trong buổi đánh', 409);
    }
    const guest = newParticipant(id, {
      id: `p-guest-${crypto.randomUUID()}`,
      userName: input.name,
      userPhone: input.phone || undefined,
      isGuest: true,
      gender: input.gender,
      confirmedAt: new Date().toISOString(),
      confirmedBy: actor.name,
      guestSurcharge: existing.guestSurcharge ?? 0,
      paymentStatus: 'UNPAID',
    });
    let participants = [...existing.participants, guest];
    if (input.paidByParticipantId) {
      const result = applyPayerChanges(participants, [
        { participantId: guest.id, paidByParticipantId: input.paidByParticipantId },
      ]);
      if (result.error) throw new ServiceError('Dữ liệu không hợp lệ', 400, result.error);
      participants = result.participants;
    }
    const { session, calculation } = withCalculation(
      await withPrepaidDefaults(db, { ...existing, participants }, mongoSession)
    );
    await saveSession(db, mongoSession, existing, session);
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'SESSION_PARTICIPANT', entityId: guest.id, action: 'ADD_GUEST',
      newData: { sessionId: id, userName: guest.userName },
    });
    return { guest: session.participants.find((item) => item.id === guest.id)!, calculation };
  });
}

export async function removeGuest(id: string, participantId: string, actor: AuthSessionUser, requestId: string) {
  return withTransaction(async (db, mongoSession) => {
    const existing = await loadSession(db, mongoSession, id);
    if (!isSessionMutable(existing)) {
      throw new ServiceError('Buổi đã khóa hoặc quyết toán, không thể xóa guest', 409);
    }
    const guest = existing.participants.find((item) => item.id === participantId && item.isGuest);
    if (!guest) throw new ServiceError('Không tìm thấy khách giao lưu', 404);
    if ((guest.totalPaid || 0) > (guest.totalReimbursed || 0) || (guest.totalAdvanced || 0) > 0
      || (existing.collections || []).some((item) => item.fromParticipantId === participantId)) {
      throw new ServiceError('Khách đã có giao dịch, không thể xóa', 409, 'GUEST_HAS_TRANSACTIONS');
    }
    const { session, calculation } = withCalculation(await withPrepaidDefaults(
      db, removePerson(existing, participantId), mongoSession
    ));
    await saveSession(db, mongoSession, existing, session);
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'SESSION_PARTICIPANT', entityId: participantId, action: 'REMOVE_GUEST',
      oldData: { sessionId: id, userName: guest.userName },
    });
    return { calculation };
  });
}

export async function setAttendance(
  id: string,
  input: { participantId?: string; status: 'ATTENDING' | 'ABSENT' },
  actor: AuthSessionUser,
  requestId: string
) {
  return withTransaction(async (db, mongoSession) => {
    const existing = await loadSession(db, mongoSession, id);
    if (!isSessionMutable(existing)) {
      throw new ServiceError('Buổi đã khóa hoặc quyết toán, không thể sửa điểm danh', 409);
    }
    const target = existing.participants.find(
      (item) => item.id === input.participantId || (item.userId === actor.id && !input.participantId)
    );
    if (!target) throw new ServiceError('Không tìm thấy thông tin thành viên trong buổi', 404);
    if (!isManager(actor) && target.userId !== actor.id) {
      throw new ServiceError('Bạn không có quyền thực hiện thao tác này', 403, 'FORBIDDEN');
    }
    const quarter = await db.collection<Quarter>('quarters')
      .findOne({ id: existing.quarterId }, { session: mongoSession });
    const deadlineHours = quarter?.absenceDeadlineHours ?? 6;
    const status: AttendanceStatus = input.status === 'ATTENDING' ? 'ATTENDING'
      : checkIsBeforeDeadline(existing.sessionDate, existing.startTime, deadlineHours) ? 'ABSENT_VALID' : 'ABSENT_LATE';
    const participants = existing.participants.map((item) => (item.id === target.id
      ? { ...item, attendanceStatus: status, confirmedAt: new Date().toISOString(), confirmedBy: actor.name }
      : item));
    const { session, calculation } = withCalculation(
      await withPrepaidDefaults(db, { ...existing, participants }, mongoSession)
    );
    await saveSession(db, mongoSession, existing, session);
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'SESSION_PARTICIPANT', entityId: target.id, action: 'ATTENDANCE',
      oldData: { attendanceStatus: target.attendanceStatus },
      newData: { attendanceStatus: status, sessionId: id },
    });
    return {
      participant: session.participants.find((item) => item.id === target.id)!,
      calculation,
      status,
      deadlineHours,
    };
  });
}
