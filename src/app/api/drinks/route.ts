import { NextResponse } from 'next/server';
import { drinkSchema, parseJsonBody } from '@/lib/api-validation';
import { createDrink, listDrinks } from '@/lib/drink-service';
import { requestIdOf, requireManager, requireUser, route } from '@/lib/http';

export const GET = route('Lỗi tải danh mục nước', async (req) => {
  await requireUser();
  const includeInactive = new URL(req.url).searchParams.get('includeInactive') === 'true';
  return NextResponse.json({ drinks: await listDrinks(includeInactive) });
});

export const POST = route('Lỗi thêm loại nước', async (req) => {
  const user = await requireManager();
  const body = await parseJsonBody(req, drinkSchema);
  return NextResponse.json({ success: true, drink: await createDrink(body, user, requestIdOf(req)) });
});
