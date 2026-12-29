import { NextResponse } from 'next/server';
import { parseJsonBody, quarterConfigSchema } from '@/lib/api-validation';
import { requestIdOf, requireManager, requireUser, route } from '@/lib/http';
import { deleteQuarter, getQuarterDetail, updateQuarter } from '@/lib/quarter-admin-service';

export const GET = route<{ id: string }>('Lỗi cấu hình quý', async (_req, { id }) => {
  const user = await requireUser();
  return NextResponse.json(await getQuarterDetail(id, user));
});

export const PUT = route<{ id: string }>('Lỗi cấu hình quý', async (req, { id }) => {
  const user = await requireManager();
  const { version, ...changes } = await parseJsonBody(req, quarterConfigSchema);
  const quarter = await updateQuarter(id, version, changes, user, requestIdOf(req));
  return NextResponse.json({ success: true, quarter });
});

export const DELETE = route<{ id: string }>('Lỗi cấu hình quý', async (req, { id }) => {
  const user = await requireManager();
  await deleteQuarter(id, user, requestIdOf(req));
  return NextResponse.json({ success: true });
});
