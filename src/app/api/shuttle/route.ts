import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { errorResponse, requireManager, requireUser } from '@/lib/http';
import { isManager } from '@/lib/policy';
import { InventoryMovement, ShuttlecockBatch } from '@/lib/types';
import { adjustShuttleStock, purchaseShuttleBatch } from '@/lib/inventory-service';
import { inventoryActionSchema, parseJsonBody, shuttleBatchSchema } from '@/lib/api-validation';

export async function GET() {
  try {
    const user = await requireUser();
    const db = await getDb();
    const batches = await db
      .collection<ShuttlecockBatch>('shuttle_batches')
      .find({ cancelledAt: { $exists: false } })
      .sort({ purchaseDate: -1 })
      .toArray();

    // Tính tổng tồn kho quả cầu
    const totalRemaining = batches.reduce((sum, b) => sum + (b.remainingBalls || 0), 0);
    const [stock] = await db.collection<InventoryMovement>('inventory_movements')
      .aggregate<{ total: number }>([{ $group: { _id: null, total: { $sum: '$quantity' } } }])
      .toArray();
    const movementStock = stock?.total ?? 0;

    return NextResponse.json({
      batches: isManager(user)
        ? batches
        : batches.map((batch) => ({ ...batch, payerUserId: undefined, payerName: undefined })),
      totalRemaining,
      movementStock,
      isReconciled: movementStock === totalRemaining,
      lowStock: totalRemaining < Number(process.env.LOW_STOCK_THRESHOLD || 12),
    });
  } catch (error: unknown) {
    return errorResponse(error, 'Lỗi tải tồn kho cầu');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireManager();

    const body = await parseJsonBody(req, shuttleBatchSchema);
    const batch = await purchaseShuttleBatch(body, user, req.headers.get('x-request-id') || crypto.randomUUID());
    return NextResponse.json({ success: true, batch });
  } catch (error: unknown) {
    return errorResponse(error, 'Lỗi nhập kho cầu');
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireManager();
    const body = await parseJsonBody(req, inventoryActionSchema);
    const batch = await adjustShuttleStock(body, user, req.headers.get('x-request-id') || crypto.randomUUID());
    return NextResponse.json({ success: true, batch });
  } catch (error: unknown) {
    return errorResponse(error, 'Lỗi điều chỉnh kho cầu');
  }
}
