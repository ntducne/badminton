import { NextResponse } from 'next/server';
import { parseJsonBody, updateUserSchema } from '@/lib/api-validation';
import { forbidden, requestIdOf, requireManager, requireUser, route } from '@/lib/http';
import { canViewPersonal } from '@/lib/policy';
import { getUser, updateUser } from '@/lib/user-service';

export const GET = route<{ id: string }>('Đã có lỗi xảy ra', async (_req, { id }) => {
  const actor = await requireUser();
  if (!canViewPersonal(actor, id)) throw forbidden();
  return NextResponse.json({ user: await getUser(id) });
});

export const PUT = route<{ id: string }>('Đã có lỗi xảy ra', async (req, { id }) => {
  const actor = await requireManager();
  const body = await parseJsonBody(req, updateUserSchema);
  return NextResponse.json({ success: true, user: await updateUser(id, body, actor, requestIdOf(req)) });
});
