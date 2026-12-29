import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireUser, route } from '@/lib/http';
import { loadSessionSummary } from '@/lib/session-summary-loader';

export const GET = route<{ id: string }>('Lỗi tải buổi đánh', async (_req, { id }) => {
  const user = await requireUser();
  const summary = await loadSessionSummary(await getDb(), id, user);
  if (!summary) return NextResponse.json({ error: 'Không tìm thấy buổi đánh' }, { status: 404 });
  return NextResponse.json(summary);
});
