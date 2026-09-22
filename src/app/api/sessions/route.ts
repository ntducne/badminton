import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import type { Filter } from 'mongodb';
import { Session, SessionCourt, QuarterMember, Quarter, Venue } from '@/lib/types';
import { createSessionSchema, parseJsonBody, RequestValidationError, validationErrorResponse } from '@/lib/api-validation';
import { sanitizeSessionForUser } from '@/lib/data-access';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 });
    const db = await getDb();
    const { searchParams } = new URL(req.url);
    const quarterId = searchParams.get('quarterId');

    const filter: Filter<Session> = {};
    if (quarterId) {
      filter.quarterId = quarterId;
    }

    const sessions = await db
      .collection<Session>('sessions')
      .find(filter)
      .sort({ sessionDate: -1, startTime: -1 })
      .toArray();

    return NextResponse.json({ sessions: sessions.map((session) => sanitizeSessionForUser(session, user)) });
  } catch (error: unknown) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Lỗi tải danh sách buổi đánh' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 });

    const db = await getDb();
    const body = await parseJsonBody(req, createSessionSchema);

    // 1. Quý hoạt động từ DB nếu không truyền
    let quarterId = body.quarterId;
    let activeQuarter: Quarter | null = null;
    if (!quarterId) {
      activeQuarter = await db.collection<Quarter>('quarters').findOne({ status: 'ACTIVE' });
      if (!activeQuarter) {
        activeQuarter = await db.collection<Quarter>('quarters').findOne(
          { status: { $in: ['ACTIVE', 'SETTLED', 'PLANNING'] } },
          { sort: { createdAt: -1 } }
        ) || await db.collection<Quarter>('quarters').findOne({}, { sort: { createdAt: -1 } });
      }
      quarterId = activeQuarter?.id;
    } else {
      activeQuarter = await db.collection<Quarter>('quarters').findOne({ id: quarterId });
    }

    if (!quarterId) {
      return NextResponse.json({ error: 'Chưa có quý hoạt động nào được cấu hình trong hệ thống' }, { status: 400 });
    }

    // 2. Địa điểm sân từ DB nếu không truyền
    let venueId = body.venueId;
    let venueName = body.venueName;
    const defaultVenue = (!venueId || !venueName)
      ? await db.collection<Venue>('venues').findOne({})
      : null;
    if (!venueId) venueId = defaultVenue?.id || 'venue-default';
    if (!venueName) venueName = defaultVenue?.name || 'Sân cầu lông';

    const { sessionDate, startTime, endTime } = body;

    const conflictingSession = await db.collection<Session>('sessions').findOne({
      venueId,
      sessionDate,
      status: { $ne: 'CANCELLED' },
      startTime: { $lt: endTime },
      endTime: { $gt: startTime },
    });
    if (conflictingSession) {
      return NextResponse.json(
        { error: `Trùng lịch với buổi ${conflictingSession.sessionCode} tại cùng địa điểm` },
        { status: 409 }
      );
    }

    // 3. Tính thời lượng chính xác theo giờ bắt đầu và kết thúc
    const [startH, startM] = startTime.split(':').map(Number);
    const [endH, endM] = endTime.split(':').map(Number);
    const durationHours = Math.max(0.25, Number(((endH * 60 + endM - (startH * 60 + startM)) / 60).toFixed(2)));

    // 4. Lấy danh sách thành viên cố định trong quý để đưa vào điểm danh mặc định
    const quarterMembers = await db.collection<QuarterMember>('quarter_members').find({ quarterId, isActive: true }).toArray();

    const targetPlayers = body.targetPlayers ?? activeQuarter?.defaultTargetPlayers ?? (quarterMembers.length || 8);
    const guestSurcharge = body.guestSurcharge ?? activeQuarter?.defaultGuestSurcharge ?? 0;
    const hourlyRate = body.hourlyRate ?? defaultVenue?.defaultHourlyRate ?? 100000;
    const courtNumbers = body.courtNumbers
      || (defaultVenue?.courts && defaultVenue.courts.length > 0 ? defaultVenue.courts[0].courtNumber : 'Sân 1');

    // Đếm số buổi hiện tại để sinh mã B-X
    const count = await db.collection('sessions').countDocuments({ quarterId });
    const sessionCode = `B-${count + 1}`;

    const participants = quarterMembers.map((qm) => ({
      id: `p-${crypto.randomUUID()}`,
      sessionId: '',
      userId: qm.userId,
      userName: qm.userName,
      userPhone: qm.userPhone,
      isGuest: false,
      attendanceStatus: 'ATTENDING' as const,
      courtFeeShare: 0,
      shuttleFeeShare: 0,
      drinkFeeShare: 0,
      otherFeeShare: 0,
      guestSurcharge: 0,
      totalCost: 0,
      totalAdvanced: 0,
      totalPaid: 0,
      debtAmount: 0,
      netSettlement: 0,
      paymentStatus: 'PAID' as const,
    }));

    const courts: SessionCourt[] = courtNumbers.split(',').map((c: string, idx: number) => ({
      id: `sc-${crypto.randomUUID()}-${idx}`,
      sessionId: '',
      courtName: c.trim(),
      hours: durationHours,
      hourlyRate,
      totalCost: Math.round(durationHours * hourlyRate),
    }));

    const totalCourtFee = courts.reduce((sum, c) => sum + c.totalCost, 0);

    const newSession: Session = {
      id: `session-${crypto.randomUUID()}`,
      quarterId,
      venueId,
      venueName,
      sessionCode,
      sessionDate,
      startTime,
      endTime,
      status: 'OPEN',
      version: 0,
      settlementVersion: 0,
      targetPlayers,
      guestSurcharge,
      totalCourtFee,
      totalShuttleFee: 0,
      totalDrinkFee: 0,
      totalOtherFee: 0,
      totalExpense: totalCourtFee,
      totalGuestRevenue: 0,
      isSettled: false,
      courts,
      participants,
      shuttleUsages: [],
      drinks: [],
      expenses: [],
      advances: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Update sessionId in children
    newSession.courts.forEach((c) => (c.sessionId = newSession.id));
    newSession.participants.forEach((p) => (p.sessionId = newSession.id));

    await db.collection('sessions').insertOne(newSession);

    return NextResponse.json({ success: true, session: newSession });
  } catch (error: unknown) {
    if (error instanceof RequestValidationError) return validationErrorResponse(error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Lỗi tạo buổi đánh' }, { status: 500 });
  }
}
