import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { createMemberSchema, parseJsonBody } from '@/lib/api-validation';
import { requestIdOf, requireManager, requireUser, route } from '@/lib/http';
import { addMember } from '@/lib/member-service';
import { paymentOutstanding } from '@/lib/payment-math';
import { effectiveRole, redactMemberReport } from '@/lib/policy';
import { calculateQuarterSettlement, findCurrentQuarter } from '@/lib/quarter-service';
import { ServiceError } from '@/lib/service';
import { hasTakenPlace } from '@/lib/session-state';
import type { MemberReport, Payment, Quarter, QuarterMember, Session, User } from '@/lib/types';

export const GET = route('Lỗi tải thống kê thành viên', async (req) => {
  const currentUser = await requireUser();
  const db = await getDb();
  const requestedQuarterId = new URL(req.url).searchParams.get('quarterId');
  let quarter: Quarter | null = null;
  if (requestedQuarterId) {
    quarter = await db.collection<Quarter>('quarters').findOne({ id: requestedQuarterId });
  }
  if (!quarter) quarter = await findCurrentQuarter(db);
  if (!quarter) {
    const people = await db.collection<User>('users')
      .find({ isActive: true }, { projection: { password: 0 } })
      .sort({ name: 1, id: 1 })
      .toArray();
    return NextResponse.json({
      members: people.map((user) => redactMemberReport({
        id: user.id,
        userId: user.id,
        name: user.name,
        phone: user.phone,
        role: effectiveRole(user),
        gender: user.gender,
        bankAccount: user.bankAccount,
        bankName: user.bankName,
        attendedCount: 0,
        absentValidCount: 0,
        absentLateCount: 0,
        fixedCourtFee: 0,
        paidCourtFee: 0,
        estimatedQuarterRefund: 0,
        totalSessionDebt: 0,
        totalAdvanced: 0,
        netDebt: 0,
        isMe: user.id === currentUser.id,
      }, currentUser)),
      formerMembers: [],
      totalCount: people.length,
      currentUserId: currentUser.id,
      currentUserRole: currentUser.role,
    });
  }
  const quarterId = quarter.id;

  const allMembers = await db.collection<QuarterMember>('quarter_members').find({ quarterId }).toArray();
  const quarterMembers = allMembers.filter((member) => member.isActive);
  const sessions = await db.collection<Session>('sessions').find({ quarterId }).toArray();
  const quarterPayments = await db.collection<Payment>('payments').find({ quarterId }).toArray();
  const payments = quarterPayments.filter((payment) => payment.status !== 'CANCELLED' && payment.status !== 'REFUNDED');
  const users = await db.collection<User>('users').find({}, { projection: { password: 0 } }).toArray();

  const userMap = new Map(users.map((u) => [u.id, u]));
  const quarterLineMap = new Map(
    calculateQuarterSettlement(quarter, allMembers, sessions, quarterPayments)
      .map((line) => [line.userId, line])
  );

  const debtsOf = (userId: string) => {
    let totalSessionDebt = 0;
    let totalAdvanced = 0;
    for (const payment of payments) {
      if (payment.payerId !== userId) continue;
      if (payment.direction === 'RECEIVABLE') totalSessionDebt += paymentOutstanding(payment);
      else totalAdvanced += paymentOutstanding(payment);
    }
    return { totalSessionDebt, totalAdvanced, netDebt: totalSessionDebt - totalAdvanced };
  };

  const membersReport: MemberReport[] = quarterMembers.map((qm) => {
    const user = userMap.get(qm.userId);
    let attendedCount = 0;
    let absentValidCount = 0;
    let absentLateCount = 0;
    for (const s of sessions) {
      const participant = s.participants.find((p) => p.userId === qm.userId);
      if (participant?.attendanceStatus === 'ATTENDING' && hasTakenPlace(s)) attendedCount++;
      if (participant?.attendanceStatus === 'ABSENT_VALID') absentValidCount++;
      if (participant?.attendanceStatus === 'ABSENT_LATE') absentLateCount++;
    }

    const quarterLine = quarterLineMap.get(qm.userId);
    return redactMemberReport({
      id: qm.id,
      userId: qm.userId,
      name: qm.userName,
      phone: qm.userPhone,
      role: effectiveRole(user || {}),
      gender: user?.gender,
      bankAccount: user?.bankAccount,
      bankName: user?.bankName,
      attendedCount,
      absentValidCount,
      absentLateCount,
      fixedCourtFee: qm.fixedCourtFee,
      paidCourtFee: qm.paidAmount,
      estimatedQuarterRefund: Math.max(0, -(quarterLine?.finalBalance || 0)),
      actualQuarterObligation: quarterLine?.actualCourtObligation || 0,
      quarterBalance: quarterLine?.finalBalance || 0,
      ...debtsOf(qm.userId),
      isMe: Boolean(
        (currentUser.id && currentUser.id === qm.userId)
        || (currentUser.phone && currentUser.phone === qm.userPhone)
      ),
    }, currentUser);
  });

  const formerMembers = allMembers
    .filter((member) => !member.isActive)
    .map((member) => ({
      id: member.id,
      userId: member.userId,
      name: member.userName,
      leftDate: member.leftDate,
      ...debtsOf(member.userId),
    }))
    .filter((member) => (member.totalSessionDebt || member.totalAdvanced)
      && (currentUser.role !== 'USER' || member.userId === currentUser.id));

  return NextResponse.json({
    members: membersReport,
    formerMembers,
    totalCount: quarterMembers.length,
    currentUserId: currentUser.id,
    currentUserRole: currentUser.role,
    quarterName: quarter.name,
    quarterId,
    quarterStatus: quarter.status,
  });
});

export const POST = route('Lỗi thêm thành viên', async (req) => {
  const currentUser = await requireManager();
  const body = await parseJsonBody(req, createMemberSchema);
  const db = await getDb();
  let quarter: Quarter | null = null;
  if (body.quarterId) quarter = await db.collection<Quarter>('quarters').findOne({ id: body.quarterId });
  if (!quarter) quarter = await findCurrentQuarter(db);
  if (!quarter) throw new ServiceError('Không tìm thấy quý', 404);

  const member = await addMember(quarter.id, body, currentUser, requestIdOf(req));
  return NextResponse.json({
    success: true,
    member: {
      id: member.id,
      userId: member.userId,
      name: member.userName,
      phone: member.userPhone,
      fixedCourtFee: member.fixedCourtFee,
      paidAmount: member.paidAmount,
    },
  }, { status: 201 });
});
