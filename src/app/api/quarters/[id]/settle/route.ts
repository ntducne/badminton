import { NextResponse } from 'next/server';
import { parseJsonBody, quarterSettlementSchema } from '@/lib/api-validation';
import { requestIdOf, requireManager, requireUser, route } from '@/lib/http';
import { canViewPersonal } from '@/lib/policy';
import { changeQuarterSettlementState, previewQuarterSettlement, settleQuarter } from '@/lib/quarter-service';

export const GET = route<{ id: string }>('Lỗi xem quyết toán quý', async (_req, { id }) => {
  const user = await requireUser();
  const preview = await previewQuarterSettlement(id);
  return NextResponse.json({ ...preview, lines: preview.lines.filter((line) => canViewPersonal(user, line.userId)) });
});

export const POST = route<{ id: string }>('Lỗi quyết toán quý', async (req, { id }) => {
  const user = await requireManager();
  const body = await parseJsonBody(req, quarterSettlementSchema);
  const requestId = requestIdOf(req);
  if (body.action === 'SETTLE') {
    const settlement = await settleQuarter(id, user, requestId, body.notes);
    return NextResponse.json({ success: true, settlement });
  }
  const quarter = await changeQuarterSettlementState(id, body.action, user, requestId, 'reason' in body ? body.reason : undefined);
  return NextResponse.json({ success: true, quarter });
});
