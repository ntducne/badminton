import { NextResponse } from 'next/server';
import { parseJsonBody, updateScheduleSchema } from '@/lib/api-validation';
import { requestIdOf, requireManager, requireUser, route } from '@/lib/http';
import { deleteSchedule, getSchedule, updateSchedule } from '@/lib/schedule-service';

type Params = { id: string; scheduleId: string };

export const GET = route<Params>('Lỗi cấu hình quý', async (_req, { id, scheduleId }) => {
  await requireUser();
  return NextResponse.json({ schedule: await getSchedule(id, scheduleId) });
});

export const PUT = route<Params>('Lỗi cấu hình quý', async (req, { id, scheduleId }) => {
  const user = await requireManager();
  const body = await parseJsonBody(req, updateScheduleSchema);
  const result = await updateSchedule(id, scheduleId, body, user, requestIdOf(req));
  return NextResponse.json({ success: true, ...result });
});

export const DELETE = route<Params>('Lỗi cấu hình quý', async (req, { id, scheduleId }) => {
  const user = await requireManager();
  const result = await deleteSchedule(id, scheduleId, user, requestIdOf(req));
  return NextResponse.json({ success: true, ...result });
});
