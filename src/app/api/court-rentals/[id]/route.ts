import { NextResponse } from 'next/server';
import { cancelRecordSchema, parseJsonBody, updateCourtRentalSchema } from '@/lib/api-validation';
import { requestIdOf, requireManager, route } from '@/lib/http';
import { cancelSpend, COURT_RENTAL, getSpend, updateSpend } from '@/lib/spend-service';
import type { CourtRental } from '@/lib/types';

export const GET = route<{ id: string }>('Đã có lỗi xảy ra', async (_req, { id }) => {
  await requireManager();
  return NextResponse.json({ rental: await getSpend<CourtRental>(COURT_RENTAL, id) });
});

export const PUT = route<{ id: string }>('Đã có lỗi xảy ra', async (req, { id }) => {
  const user = await requireManager();
  const { version, ...changes } = await parseJsonBody(req, updateCourtRentalSchema);
  const rental = await updateSpend(COURT_RENTAL, id, version, changes, user, requestIdOf(req));
  return NextResponse.json({ success: true, rental });
});

export const DELETE = route<{ id: string }>('Đã có lỗi xảy ra', async (req, { id }) => {
  const user = await requireManager();
  const { version, reason } = await parseJsonBody(req, cancelRecordSchema);
  const rental = await cancelSpend(COURT_RENTAL, id, version, reason, user, requestIdOf(req));
  return NextResponse.json({ success: true, rental });
});
