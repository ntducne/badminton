import { NextResponse } from 'next/server';
import { pagedAuditQuerySchema, parseQuery } from '@/lib/api-validation';
import { requireManager, route } from '@/lib/http';
import { getDb } from '@/lib/db';
import { findPage } from '@/lib/find-page';
import { auditFilter } from '@/lib/list-filters';
import type { AuditLog } from '@/lib/types';

export const GET = route('Đã có lỗi xảy ra', async (req) => {
  await requireManager();
  const params = new URL(req.url).searchParams;
  const collection = (await getDb()).collection<AuditLog>('audit_logs');
  if (params.get('page')) {
    const { page, pageSize, ...query } = parseQuery(req.url, pagedAuditQuerySchema);
    const { items, pagination } = await findPage(collection, auditFilter(query), { createdAt: -1 }, { page, pageSize });
    return NextResponse.json({ logs: items, pagination });
  }
  const limit = Math.min(200, Math.max(1, Number(params.get('limit')) || 100));
  const filter = auditFilter({
    entityType: params.get('entityType') || undefined,
    entityId: params.get('entityId') || undefined,
  });
  const logs = await collection
    .find(filter, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(limit).toArray();
  return NextResponse.json({ logs });
});
