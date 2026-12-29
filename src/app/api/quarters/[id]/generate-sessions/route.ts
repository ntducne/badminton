import { NextResponse } from 'next/server';
import { generateSessionsSchema, parseJsonBody } from '@/lib/api-validation';
import { requestIdOf, requireManager, route } from '@/lib/http';
import { generateSessions } from '@/lib/schedule-service';

export const POST = route<{ id: string }>('Lỗi tạo buổi đánh', async (req, { id }) => {
  const user = await requireManager();
  const { dryRun } = await parseJsonBody(req, generateSessionsSchema);
  const result = await generateSessions(id, dryRun, user, requestIdOf(req));
  return NextResponse.json({ success: true, ...result });
});
