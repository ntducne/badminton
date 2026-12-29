import { NextResponse } from 'next/server';
import { parseJsonBody, updateDrinkSchema } from '@/lib/api-validation';
import { getDrink, updateDrink } from '@/lib/drink-service';
import { requestIdOf, requireManager, requireUser, route } from '@/lib/http';

export const GET = route<{ id: string }>('Lỗi tải danh mục nước', async (_req, { id }) => {
  await requireUser();
  return NextResponse.json({ drink: await getDrink(id) });
});

export const PUT = route<{ id: string }>('Lỗi tải danh mục nước', async (req, { id }) => {
  const user = await requireManager();
  const body = await parseJsonBody(req, updateDrinkSchema);
  return NextResponse.json({ success: true, drink: await updateDrink(id, body, user, requestIdOf(req)) });
});

export const DELETE = route<{ id: string }>('Lỗi tải danh mục nước', async (req, { id }) => {
  const user = await requireManager();
  const drink = await updateDrink(id, { isActive: false }, user, requestIdOf(req));
  return NextResponse.json({ success: true, drink });
});
