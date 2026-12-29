import { NextResponse } from 'next/server';
import { courtRentalSchema, parseJsonBody } from '@/lib/api-validation';
import { requestIdOf, requireManager, route } from '@/lib/http';
import { COURT_RENTAL, createCourtRental, listSpend } from '@/lib/spend-service';
import type { CourtRental } from '@/lib/types';

export const GET = route('Đã có lỗi xảy ra', async (req) => {
  await requireManager();
  const params = new URL(req.url).searchParams;
  const filter = Object.fromEntries(
    ['quarterId', 'venueId'].flatMap((key) => (params.get(key) ? [[key, params.get(key)!]] : []))
  );
  const { records, totalAmount } = await listSpend<CourtRental>(COURT_RENTAL, filter);
  return NextResponse.json({ rentals: records, totalAmount });
});

export const POST = route('Đã có lỗi xảy ra', async (req) => {
  const user = await requireManager();
  const body = await parseJsonBody(req, courtRentalSchema);
  const rental = await createCourtRental(body, user, requestIdOf(req));
  return NextResponse.json({ success: true, rental }, { status: 201 });
});
