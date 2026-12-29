import { NextResponse } from 'next/server';
import { parseJsonBody, roleSchema } from '@/lib/api-validation';
import { requestIdOf, requireManager, route } from '@/lib/http';
import { setUserRole } from '@/lib/user-service';

export const PUT = route<{ id: string }>('Đã có lỗi xảy ra', async (req, { id }) => {
  const actor = await requireManager();
  const { role } = await parseJsonBody(req, roleSchema);
  return NextResponse.json({ success: true, user: await setUserRole(id, role, actor, requestIdOf(req)) });
});
