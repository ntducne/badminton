import { NextResponse } from 'next/server';
import { createScheduleSchema, parseJsonBody } from '@/lib/api-validation';
import { requestIdOf, requireManager, requireUser, route } from '@/lib/http';
import { createSchedule, listSchedules } from '@/lib/schedule-service';

export const GET = route<{ id: string }>('Lỗi cấu hình quý', async (_req, { id }) => {
  await requireUser();
  return NextResponse.json({ schedules: await listSchedules(id) });
});

export const POST = route<{ id: string }>('Lỗi cấu hình quý', async (req, { id }) => {
  const user = await requireManager();
  const body = await parseJsonBody(req, createScheduleSchema);
  const schedule = await createSchedule(id, body, user, requestIdOf(req));
  return NextResponse.json({ success: true, schedule }, { status: 201 });
});
