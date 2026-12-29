import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { DEFAULT_GUEST_FEMALE_SURCHARGE } from '@/lib/calculations';
import { getDb } from '@/lib/db';
import { errorResponse } from '@/lib/http';
import type { Quarter, QuarterMember, SchedulePlan, Venue } from '@/lib/types';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 });

    const db = await getDb();

    // 1. Quý hoạt động
    const quarter = (await db.collection<Quarter>('quarters').findOne({ status: 'ACTIVE' }))
      || (await db.collection<Quarter>('quarters').findOne({ status: { $in: ['ACTIVE', 'SETTLED', 'PLANNING'] } }, { sort: { createdAt: -1 } }))
      || (await db.collection<Quarter>('quarters').findOne({}, { sort: { createdAt: -1 } }));

    let memberCount = 0;
    if (quarter) {
      memberCount = await db.collection<QuarterMember>('quarter_members').countDocuments({
        quarterId: quarter.id,
        isActive: true,
      });
    }

    // 2. Địa điểm sân
    const venue = await db.collection<Venue>('venues').findOne({});

    // 3. Lịch định kỳ nếu có
    const schedule = quarter
      ? await db.collection<SchedulePlan>('schedules').findOne({ quarterId: quarter.id, isActive: true })
      : await db.collection<SchedulePlan>('schedules').findOne({ isActive: true });

    return NextResponse.json({
      quarter: quarter ? {
        id: quarter.id,
        name: quarter.name,
        status: quarter.status,
        defaultTargetPlayers: quarter.defaultTargetPlayers,
        defaultGuestSurcharge: quarter.defaultGuestSurcharge,
        defaultGuestFemaleSurcharge: quarter.defaultGuestFemaleSurcharge ?? DEFAULT_GUEST_FEMALE_SURCHARGE,
        memberCount,
      } : null,
      venue: venue ? {
        id: venue.id,
        name: venue.name,
        defaultHourlyRate: venue.defaultHourlyRate,
        courtNumbers: venue.courts && venue.courts.length > 0
          ? venue.courts.map((c) => c.courtNumber).join(', ')
          : '',
      } : null,
      schedule: schedule ? {
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        courtNumbers: schedule.courtNumbers,
        targetPlayers: schedule.targetPlayers,
        estimatedHourlyPrice: schedule.estimatedHourlyPrice,
      } : null,
    });
  } catch (error: unknown) {
    return errorResponse(error, 'Lỗi lấy cấu hình mặc định');
  }
}
