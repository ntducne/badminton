import { NextResponse } from 'next/server';
import { requestIdOf, requireManager, route } from '@/lib/http';
import { activateQuarter } from '@/lib/quarter-admin-service';

export const POST = route<{ id: string }>('Lỗi cấu hình quý', async (req, { id }) => {
  const user = await requireManager();
  return NextResponse.json({ success: true, ...await activateQuarter(id, user, requestIdOf(req)) });
});
