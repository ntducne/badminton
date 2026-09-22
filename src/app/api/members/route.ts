import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { paymentOutstanding } from '@/lib/finance-service';
import { calculateQuarterSettlement, getOrCreateActiveQuarter } from '@/lib/quarter-service';
import { User, Quarter, QuarterMember, Session, Payment, PaymentStatus } from '@/lib/types';
import { parseJsonBody, createMemberSchema, RequestValidationError, validationErrorResponse } from '@/lib/api-validation';
import bcrypt from 'bcryptjs';

export async function GET(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 });
    }

    const db = await getDb();
    const { searchParams } = new URL(req.url);
    const requestedQuarterId = searchParams.get('quarterId');
    let quarter: Quarter | null = null;
    if (requestedQuarterId) {
      quarter = await db.collection<Quarter>('quarters').findOne({ id: requestedQuarterId });
    }
    if (!quarter) {
      quarter = await getOrCreateActiveQuarter(db);
    }
    const quarterId = quarter.id;

    // Lấy danh sách thành viên cố định trong quý
    const quarterMembers = await db
      .collection<QuarterMember>('quarter_members')
      .find({ quarterId, isActive: true })
      .toArray();

    // Lấy tất cả các buổi đánh trong quý để tổng hợp công nợ
    const sessions = await db
      .collection<Session>('sessions')
      .find({ quarterId })
      .toArray();
    const payments = await db.collection<Payment>('payments')
      .find({ quarterId, status: { $nin: ['CANCELLED', 'REFUNDED'] } })
      .toArray();

    // Lấy thông tin tài khoản user
    const users = await db
      .collection<User>('users')
      .find({ isActive: true }, { projection: { password: 0 } })
      .toArray();

    const userMap = new Map(users.map((u) => [u.id, u]));
    const quarterLines = quarter
      ? calculateQuarterSettlement(quarter, quarterMembers, sessions)
      : [];
    const quarterLineMap = new Map(quarterLines.map((line) => [line.userId, line]));

    // Thống kê từng người:
    // - Số buổi đi
    // - Số buổi nghỉ hợp lệ
    // - Số buổi nghỉ muộn
    // - Tổng nợ buổi
    // - Tổng tiền đã ứng hộ nhóm
    // - Tiền sân quý đã đóng
    const membersReport = quarterMembers.map((qm) => {
      const user = userMap.get(qm.userId);
      let attendedCount = 0;
      let absentValidCount = 0;
      let absentLateCount = 0;
      let totalSessionDebt = 0;
      let totalAdvanced = 0;

      for (const s of sessions) {
        const participant = s.participants.find((p) => p.userId === qm.userId);
        if (participant) {
          if (participant.attendanceStatus === 'ATTENDING') attendedCount++;
          if (participant.attendanceStatus === 'ABSENT_VALID') absentValidCount++;
          if (participant.attendanceStatus === 'ABSENT_LATE') absentLateCount++;

        }
      }
      for (const payment of payments) {
        if (payment.payerId !== qm.userId) continue;
        if (payment.direction === 'RECEIVABLE') totalSessionDebt += paymentOutstanding(payment);
        else totalAdvanced += paymentOutstanding(payment);
      }

      const quarterLine = quarterLineMap.get(qm.userId);
      const estimatedQuarterRefund = Math.max(0, -(quarterLine?.finalBalance || 0));

      const isMe = Boolean(
        (currentUser.id && currentUser.id === qm.userId) ||
        (currentUser.phone && currentUser.phone === qm.userPhone)
      );

      return {
        id: qm.id,
        userId: qm.userId,
        name: qm.userName,
        phone: qm.userPhone,
        role: user?.role || 'MEMBER',
        bankAccount: user?.bankAccount,
        bankName: user?.bankName,
        attendedCount,
        absentValidCount,
        absentLateCount,
        fixedCourtFee: qm.fixedCourtFee,
        paidCourtFee: qm.paidAmount,
        estimatedQuarterRefund,
        actualQuarterObligation: quarterLine?.actualCourtObligation || 0,
        quarterBalance: quarterLine?.finalBalance || 0,
        totalSessionDebt,
        totalAdvanced,
        netDebt: totalSessionDebt - totalAdvanced,
        isMe,
      };
    });

    return NextResponse.json({
      members: membersReport,
      totalCount: quarterMembers.length,
      currentUserId: currentUser.id,
      currentUserRole: currentUser.role,
      quarterName: quarter?.name,
      quarterId,
      quarterStatus: quarter?.status,
    });
  } catch (error: unknown) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Lỗi tải thống kê thành viên' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 });

    const body = await parseJsonBody(req, createMemberSchema);
    const db = await getDb();

    let quarter: Quarter | null = null;
    if (body.quarterId) {
      quarter = await db.collection<Quarter>('quarters').findOne({ id: body.quarterId });
    }
    if (!quarter) {
      quarter = await getOrCreateActiveQuarter(db);
    }

    const cleanPhone = body.phone.trim();
    const cleanName = body.name.trim();

    // 1. Tìm hoặc tạo user trong users
    const existingUser = await db.collection<User>('users').findOne({ phone: cleanPhone });
    let userId = existingUser?.id || '';
    if (!existingUser) {
      userId = `u-${crypto.randomUUID()}`;
      const defaultPassword = await bcrypt.hash('123456', 10);
      const newUser: User = {
        id: userId,
        name: cleanName,
        phone: cleanPhone,
        password: defaultPassword,
        role: 'MEMBER',
        bankName: body.bankName || undefined,
        bankAccount: body.bankAccount || undefined,
        accountName: body.accountName || cleanName.toUpperCase(),
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await db.collection<User>('users').insertOne(newUser);
    } else {
      await db.collection<User>('users').updateOne(
        { id: existingUser.id },
        {
          $set: {
            name: cleanName,
            ...(body.bankName ? { bankName: body.bankName } : {}),
            ...(body.bankAccount ? { bankAccount: body.bankAccount } : {}),
            ...(body.accountName ? { accountName: body.accountName } : {}),
            updatedAt: new Date().toISOString(),
          },
        }
      );
    }

    // 2. Kiểm tra thành viên trong quý
    const existingQuarterMember = await db.collection<QuarterMember>('quarter_members').findOne({
      quarterId: quarter.id,
      userId,
    });

    const fixedCourtFee = Number(body.fixedCourtFee || 0);
    const paidAmount = Number(body.paidAmount || 0);
    const paymentStatus: PaymentStatus =
      fixedCourtFee > 0 && paidAmount >= fixedCourtFee
        ? 'PAID'
        : paidAmount > 0
        ? 'PARTIAL'
        : 'UNPAID';

    let quarterMemberId = '';

    if (existingQuarterMember) {
      if (existingQuarterMember.isActive) {
        return NextResponse.json({ error: 'Thành viên này đã có trong danh sách quý hiện tại' }, { status: 409 });
      }
      quarterMemberId = existingQuarterMember.id;
      await db.collection<QuarterMember>('quarter_members').updateOne(
        { id: existingQuarterMember.id },
        {
          $set: {
            isActive: true,
            userName: cleanName,
            userPhone: cleanPhone,
            fixedCourtFee,
            paidAmount,
            paymentStatus,
            notes: body.notes || existingQuarterMember.notes || '',
          },
        }
      );
    } else {
      quarterMemberId = `qm-${crypto.randomUUID()}`;
      const newQuarterMember: QuarterMember = {
        id: quarterMemberId,
        quarterId: quarter.id,
        userId,
        userName: cleanName,
        userPhone: cleanPhone,
        fixedCourtFee,
        paidAmount,
        paymentStatus,
        joinedDate: new Date().toISOString().slice(0, 10),
        refundAmount: 0,
        isActive: true,
        notes: body.notes || '',
      };
      await db.collection<QuarterMember>('quarter_members').insertOne(newQuarterMember);
    }

    // 3. Nếu có đóng tiền sân quý (>0), ghi nhận vào payments và treasury
    if (paidAmount > 0) {
      const paymentId = `pay-qfee-${crypto.randomUUID()}`;
      await db.collection('payments').insertOne({
        id: paymentId,
        quarterId: quarter.id,
        payerId: userId,
        payerName: cleanName,
        expectedAmount: fixedCourtFee || paidAmount,
        paidAmount: paidAmount,
        status: paidAmount >= (fixedCourtFee || paidAmount) ? 'PAID' : 'PARTIAL',
        direction: 'RECEIVABLE',
        type: 'QUARTER_FEE',
        method: 'CASH',
        description: `Thu tiền sân quý ${quarter.name} - ${cleanName}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      await db.collection('treasury').insertOne({
        id: `tr-qfee-${crypto.randomUUID()}`,
        quarterId: quarter.id,
        type: 'QUARTER_FEE',
        direction: 'IN',
        amount: paidAmount,
        description: `Tiền sân quý ${quarter.name} từ ${cleanName}`,
        status: 'POSTED',
        createdAt: new Date().toISOString(),
        postedAt: new Date().toISOString(),
      });
    }

    // 4. Ghi Audit log
    await db.collection('audit_logs').insertOne({
      id: `audit:member:add:${crypto.randomUUID()}`,
      entityType: 'QUARTER_MEMBER',
      entityId: quarterMemberId,
      action: 'CREATE',
      oldData: null,
      newData: { userName: cleanName, userPhone: cleanPhone, fixedCourtFee, paidAmount, quarterId: quarter.id },
      userId: currentUser.id,
      userName: currentUser.name,
      requestId: req.headers.get('x-request-id') || crypto.randomUUID(),
      reason: `Thêm thành viên ${cleanName} vào ${quarter.name}`,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      member: {
        id: quarterMemberId,
        userId,
        name: cleanName,
        phone: cleanPhone,
        fixedCourtFee,
        paidAmount,
      },
    }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof RequestValidationError) {
      return validationErrorResponse(error);
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Lỗi thêm thành viên' }, { status: 500 });
  }
}

