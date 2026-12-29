import { NextResponse } from 'next/server';
import { parseJsonBody, updateSessionSchema } from '@/lib/api-validation';
import { calculateSessionFinances } from '@/lib/calculations';
import { getDb } from '@/lib/db';
import { requestIdOf, requireManager, requireUser, route } from '@/lib/http';
import { sanitizeSessionForUser } from '@/lib/policy';
import { withPrepaidDefaults } from '@/lib/prepaid';
import { deleteSession, updateSession } from '@/lib/session-service';
import type { Session } from '@/lib/types';

export const GET = route<{ id: string }>('Lỗi tải buổi đánh', async (_req, { id }) => {
  const user = await requireUser();
  const db = await getDb();
  const session = await db.collection<Session>('sessions').findOne({ id });
  if (!session) return NextResponse.json({ error: 'Không tìm thấy buổi đánh' }, { status: 404 });

  const calculation = calculateSessionFinances(await withPrepaidDefaults(db, session));
  const participants = session.status === 'CANCELLED' ? session.participants : calculation.participants;
  return NextResponse.json({
    session: sanitizeSessionForUser(session, user),
    calculation: {
      ...calculation,
      participants: sanitizeSessionForUser({ ...session, participants }, user).participants,
    },
  });
});

export const PUT = route<{ id: string }>('Lỗi cập nhật buổi đánh', async (req, { id }) => {
  const user = await requireManager();
  const body = await parseJsonBody(req, updateSessionSchema);
  const result = await updateSession(id, body, user, requestIdOf(req));
  return NextResponse.json({ success: true, ...result });
});

export const DELETE = route<{ id: string }>('Lỗi xóa buổi đánh', async (req, { id }) => {
  const user = await requireManager();
  await deleteSession(id, user, requestIdOf(req));
  return NextResponse.json({ success: true, message: 'Đã xóa buổi đánh' });
});
