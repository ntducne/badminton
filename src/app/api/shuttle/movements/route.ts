import { NextResponse } from 'next/server';
import { pageQuerySchema, parseQuery } from '@/lib/api-validation';
import { getDb } from '@/lib/db';
import { findPage } from '@/lib/find-page';
import { requireUser, route } from '@/lib/http';
import { isManager } from '@/lib/policy';
import type { InventoryMovement, ShuttlecockBatch } from '@/lib/types';

export const GET = route('Lỗi tải tồn kho cầu', async (req) => {
  const user = await requireUser();
  const paging = parseQuery(req.url, pageQuerySchema);
  const db = await getDb();
  const { items, pagination } = await findPage(
    db.collection<InventoryMovement>('inventory_movements'), {}, { createdAt: -1 }, paging
  );
  const batches = await db.collection<ShuttlecockBatch>('shuttle_batches')
    .find(
      { id: { $in: [...new Set(items.map((movement) => movement.batchId))] } },
      { projection: { _id: 0, id: 1, brandName: 1, batchCode: 1 } }
    )
    .toArray();
  const batchById = new Map(batches.map((batch) => [batch.id, batch]));
  return NextResponse.json({
    movements: items.map((movement) => ({
      ...movement,
      ...(isManager(user) ? {} : { createdByUserId: '', createdByName: '' }),
      brandName: batchById.get(movement.batchId)?.brandName,
      batchCode: batchById.get(movement.batchId)?.batchCode,
    })),
    pagination,
  });
});
