import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireManager, route } from '@/lib/http';
import type { AuditLog } from '@/lib/types';

export const GET = route<{ id: string }>('Đã có lỗi xảy ra', async (_req, { id }) => {
  await requireManager();
  const log = await (await getDb()).collection<AuditLog>('audit_logs')
    .findOne({ id: decodeURIComponent(id) }, { projection: { _id: 0 } });
  if (!log) return NextResponse.json({ error: 'Chưa có nhật ký kiểm toán' }, { status: 404 });
  return NextResponse.json({ log });
});
