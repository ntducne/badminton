import { NextResponse } from 'next/server';
import { createUserSchema, parseJsonBody } from '@/lib/api-validation';
import { requestIdOf, requireManager, route } from '@/lib/http';
import { createUser, listUsers } from '@/lib/user-service';

export const GET = route('Đã có lỗi xảy ra', async () => {
  await requireManager();
  return NextResponse.json({ users: await listUsers() });
});

export const POST = route('Đã có lỗi xảy ra', async (req) => {
  const actor = await requireManager();
  const body = await parseJsonBody(req, createUserSchema);
  const user = await createUser(body, actor, requestIdOf(req));
  return NextResponse.json({ success: true, user }, { status: 201 });
});
