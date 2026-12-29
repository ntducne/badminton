import { NextResponse } from 'next/server';
import { attendanceSchema, parseJsonBody } from '@/lib/api-validation';
import { getCurrentUser } from '@/lib/auth';
import { errorResponse, requestIdOf } from '@/lib/http';
import { sanitizeSessionForUser } from '@/lib/policy';
import { setAttendance } from '@/lib/session-service';
import type { Session } from '@/lib/types';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Vui lòng đăng nhập để điểm danh' }, { status: 401 });
    }
    const body = await parseJsonBody(req, attendanceSchema);
    const { participant, calculation, status, deadlineHours } = await setAttendance(id, body, user, requestIdOf(req));
    const visible = sanitizeSessionForUser(
      { participants: calculation.participants, advances: [] } as unknown as Session, user
    ).participants;

    return NextResponse.json({
      success: true,
      participant,
      calculation: { ...calculation, participants: visible },
      message:
        status === 'ABSENT_VALID'
          ? `Đã báo nghỉ hợp lệ (trước deadline ${deadlineHours} tiếng, không chịu tiền sân buổi này)`
          : status === 'ABSENT_LATE'
          ? `Báo nghỉ muộn sau deadline ${deadlineHours} tiếng (vẫn chịu phần tiền sân thực tế)`
          : 'Đã xác nhận tham gia buổi đánh',
    });
  } catch (error: unknown) {
    return errorResponse(error, 'Lỗi cập nhật điểm danh');
  }
}
