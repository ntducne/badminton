import { NextResponse } from 'next/server';
import { createQuarterSchema, parseJsonBody } from '@/lib/api-validation';
import { requestIdOf, requireManager, requireUser, route } from '@/lib/http';
import { createQuarter, listQuarters } from '@/lib/quarter-admin-service';

export const GET = route('Không tìm thấy quý', async () => {
  await requireUser();
  return NextResponse.json({ quarters: await listQuarters() });
});

export const POST = route('Lỗi cấu hình quý', async (req) => {
  const user = await requireManager();
  const body = await parseJsonBody(req, createQuarterSchema);
  const result = await createQuarter(body, user, requestIdOf(req));
  return NextResponse.json({ success: true, ...result }, { status: 201 });
});
