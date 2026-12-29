import { NextResponse } from 'next/server';
import { parseJsonBody, updateVenueSchema } from '@/lib/api-validation';
import { requestIdOf, requireManager, requireUser, route } from '@/lib/http';
import { deleteVenue, getVenue, updateVenue } from '@/lib/venue-service';

export const GET = route<{ id: string }>('Đã có lỗi xảy ra', async (_req, { id }) => {
  await requireUser();
  return NextResponse.json({ venue: await getVenue(id) });
});

export const PUT = route<{ id: string }>('Đã có lỗi xảy ra', async (req, { id }) => {
  const user = await requireManager();
  const body = await parseJsonBody(req, updateVenueSchema);
  return NextResponse.json({ success: true, venue: await updateVenue(id, body, user, requestIdOf(req)) });
});

export const DELETE = route<{ id: string }>('Đã có lỗi xảy ra', async (req, { id }) => {
  const user = await requireManager();
  await deleteVenue(id, user, requestIdOf(req));
  return NextResponse.json({ success: true });
});
