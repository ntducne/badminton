import { NextResponse } from 'next/server';
import { changePasswordSchema, parseJsonBody } from '@/lib/api-validation';
import { setAuthCookie } from '@/lib/auth';
import { requestIdOf, requireUser, route } from '@/lib/http';
import { changeOwnPassword } from '@/lib/user-service';

export const POST = route('Đã có lỗi xảy ra', async (req) => {
  const user = await requireUser();
  const { currentPassword, newPassword } = await parseJsonBody(req, changePasswordSchema);
  await changeOwnPassword(user, currentPassword, newPassword, requestIdOf(req));
  const response = NextResponse.json({ success: true });
  setAuthCookie(response, user);
  return response;
});
