import { NextRequest, NextResponse } from 'next/server';
import { RequestValidationError, validationErrorResponse } from './api-validation';
import { getCurrentUser, type AuthSessionUser } from './auth';
import { isManager } from './policy';
import { ServiceError } from './service';

export async function requireUser(): Promise<AuthSessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new ServiceError('Chưa đăng nhập', 401);
  return user;
}

export function forbidden(): ServiceError {
  return new ServiceError('Bạn không có quyền thực hiện thao tác này', 403, 'FORBIDDEN');
}

export async function requireManager(): Promise<AuthSessionUser> {
  const user = await requireUser();
  if (!isManager(user)) throw forbidden();
  return user;
}

export function requestIdOf(request: Request): string {
  return request.headers.get('x-request-id') || crypto.randomUUID();
}

export function errorResponse(error: unknown, fallback: string) {
  if (error instanceof RequestValidationError) return validationErrorResponse(error);
  if (!(error instanceof ServiceError)) {
    console.error(error);
    return NextResponse.json({ error: fallback }, { status: 500 });
  }
  return NextResponse.json(
    { error: error.message, ...(error.code ? { code: error.code } : {}), ...error.details },
    { status: error.status }
  );
}

export function route<Params = Record<string, never>>(
  fallback: string,
  handler: (request: NextRequest, params: Params) => Promise<Response>
) {
  return async (request: NextRequest, context: { params: Promise<Params> }) => {
    try {
      return await handler(request, await context.params);
    } catch (error: unknown) {
      return errorResponse(error, fallback);
    }
  };
}
