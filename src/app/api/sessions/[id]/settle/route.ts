import { NextRequest, NextResponse } from 'next/server';
import { errorResponse, requireManager } from '@/lib/http';
import { reopenSession, settleSession } from '@/lib/settlement-service';
import { parseJsonBody, settleSchema } from '@/lib/api-validation';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await requireManager();

    const { action, notes } = await parseJsonBody(req, settleSchema);
    const requestId = req.headers.get('x-request-id') || crypto.randomUUID();

    if (action === 'SETTLE') {
      const result = await settleSession(id, user, notes, requestId);
      return NextResponse.json({
        success: true,
        message: result.idempotent
          ? `Buổi ${result.session.sessionCode} đã được quyết toán trước đó.`
          : `Buổi ${result.session.sessionCode} đã được quyết toán thành công!`,
        ...result,
      });
    }

    if (action === 'REOPEN') {
      const session = await reopenSession(id, user, notes, requestId);
      return NextResponse.json({
        success: true,
        message: `Đã mở lại buổi ${session.sessionCode}; kho đã được hoàn và công nợ cũ đã được hủy. Dòng tiền thực tế vẫn được giữ để đối soát.`,
        session,
      });
    }

    return NextResponse.json({ error: 'Hành động không hợp lệ' }, { status: 400 });
  } catch (error: unknown) {
    return errorResponse(error, 'Lỗi xử lý quyết toán');
  }
}
