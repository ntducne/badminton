import { NextResponse } from 'next/server';
import { authenticateUser, findLoginUser, setAuthCookie } from '@/lib/auth';
import { loginSchema, parseJsonBody } from '@/lib/api-validation';
import { getDb } from '@/lib/db';
import { route } from '@/lib/http';
import { clearLoginFailures, isLoginBlocked, recordLoginFailure } from '@/lib/login-limit';
import { ServiceError } from '@/lib/service';

const INVALID_LOGIN = 'Tài khoản hoặc mật khẩu không chính xác';

export const POST = route('Đăng nhập thất bại', async (req) => {
  const { login, password } = await parseJsonBody(req, loginSchema);
  const db = await getDb();
  const attemptKey = (await findLoginUser(login))?.id ?? login;
  if (await isLoginBlocked(db, attemptKey)) throw new ServiceError('Bạn đã nhập sai quá nhiều lần, thử lại sau 15 phút', 429, 'TOO_MANY_ATTEMPTS');

  const user = await authenticateUser(login, password);
  if (!user) {
    await recordLoginFailure(db, attemptKey);
    throw new ServiceError(INVALID_LOGIN, 401);
  }
  await clearLoginFailures(db, attemptKey);

  const response = NextResponse.json({
    success: true,
    user: { id: user.id, name: user.name, phone: user.phone, role: user.role, email: user.email },
  });
  setAuthCookie(response, user);
  return response;
});
