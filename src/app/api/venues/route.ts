import { NextResponse } from 'next/server';
import { createVenueSchema, parseJsonBody } from '@/lib/api-validation';
import { requestIdOf, requireManager, requireUser, route } from '@/lib/http';
import { createVenue, listVenues } from '@/lib/venue-service';

export const GET = route('Đã có lỗi xảy ra', async () => {
  await requireUser();
  return NextResponse.json({ venues: await listVenues() });
});

export const POST = route('Đã có lỗi xảy ra', async (req) => {
  const user = await requireManager();
  const body = await parseJsonBody(req, createVenueSchema);
  const venue = await createVenue(body, user, requestIdOf(req));
  return NextResponse.json({ success: true, venue }, { status: 201 });
});
