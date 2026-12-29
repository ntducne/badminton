import { NextRequest, NextResponse } from 'next/server';
import { errorResponse, requireManager } from '@/lib/http';
import { transitionSessionState } from '@/lib/settlement-service';
import { parseJsonBody, statusTransitionSchema } from '@/lib/api-validation';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await requireManager();

    const { status, reason } = await parseJsonBody(req, statusTransitionSchema);

    const session = await transitionSessionState(
      id,
      status,
      user,
      reason,
      req.headers.get('x-request-id') || crypto.randomUUID()
    );
    return NextResponse.json({ success: true, session });
  } catch (error: unknown) {
    return errorResponse(error, 'Không thể đổi trạng thái buổi');
  }
}
