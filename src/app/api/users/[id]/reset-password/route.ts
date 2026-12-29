import { NextResponse } from 'next/server';
import { parseOptionalJsonBody, resetPasswordSchema } from '@/lib/api-validation';
import { requestIdOf, requireManager, route } from '@/lib/http';
import { resetUserPassword } from '@/lib/user-service';

export const POST = route<{ id: string }>('Đã có lỗi xảy ra', async (req, { id }) => {
  const actor = await requireManager();
  await parseOptionalJsonBody(req, resetPasswordSchema);
  await resetUserPassword(id, actor, requestIdOf(req));
  return NextResponse.json({ success: true });
});
