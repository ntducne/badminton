import { NextResponse } from 'next/server';
import { cancelRecordSchema, parseJsonBody, updateShuttleBatchSchema } from '@/lib/api-validation';
import { requestIdOf, requireManager, route } from '@/lib/http';
import { cancelShuttleBatch, getShuttleBatch, updateShuttleBatch } from '@/lib/shuttle-batch-service';

export const GET = route<{ id: string }>('Lỗi tải tồn kho cầu', async (_req, { id }) => {
  await requireManager();
  return NextResponse.json(await getShuttleBatch(id));
});

export const PUT = route<{ id: string }>('Lỗi điều chỉnh kho cầu', async (req, { id }) => {
  const user = await requireManager();
  const { version, ...changes } = await parseJsonBody(req, updateShuttleBatchSchema);
  const batch = await updateShuttleBatch(id, version, changes, user, requestIdOf(req));
  return NextResponse.json({ success: true, batch });
});

export const DELETE = route<{ id: string }>('Lỗi điều chỉnh kho cầu', async (req, { id }) => {
  const user = await requireManager();
  const { version, reason } = await parseJsonBody(req, cancelRecordSchema);
  const batch = await cancelShuttleBatch(id, version, reason, user, requestIdOf(req));
  return NextResponse.json({ success: true, batch });
});
