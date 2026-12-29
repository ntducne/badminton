import { NextResponse } from 'next/server';
import { guestSchema, parseJsonBody } from '@/lib/api-validation';
import { requestIdOf, requireManager, route } from '@/lib/http';
import { addGuest, removeGuest } from '@/lib/session-service';

export const POST = route<{ id: string }>('Lỗi thêm khách giao lưu', async (req, { id }) => {
  const user = await requireManager();
  const body = await parseJsonBody(req, guestSchema);
  const result = await addGuest(id, body, user, requestIdOf(req));
  return NextResponse.json({ success: true, ...result });
});

export const DELETE = route<{ id: string }>('Lỗi xóa khách giao lưu', async (req, { id }) => {
  const user = await requireManager();
  const participantId = new URL(req.url).searchParams.get('participantId');
  if (!participantId) return NextResponse.json({ error: 'Thiếu mã người giao lưu' }, { status: 400 });
  const result = await removeGuest(id, participantId, user, requestIdOf(req));
  return NextResponse.json({ success: true, ...result });
});
