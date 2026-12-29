import { NextResponse } from 'next/server';
import { collectSchema, parseJsonBody } from '@/lib/api-validation';
import { collectPayerGroup } from '@/lib/finance-service';
import { requestIdOf, requireManager, route } from '@/lib/http';

export const POST = route<{ id: string }>('Lỗi cập nhật thanh toán', async (req, { id }) => {
  const user = await requireManager();
  const body = await parseJsonBody(req, collectSchema);
  const result = await collectPayerGroup(id, body, user, requestIdOf(req));
  return NextResponse.json({ success: true, ...result });
});
