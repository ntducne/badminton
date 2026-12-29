import { NextResponse } from 'next/server';
import { generalExpenseSchema, parseJsonBody } from '@/lib/api-validation';
import { requestIdOf, requireManager, route } from '@/lib/http';
import { createGeneralExpense, GENERAL_EXPENSE, listSpend } from '@/lib/spend-service';
import type { GeneralExpense } from '@/lib/types';

export const GET = route('Đã có lỗi xảy ra', async (req) => {
  await requireManager();
  const quarterId = new URL(req.url).searchParams.get('quarterId');
  const { records, totalAmount } = await listSpend<GeneralExpense>(GENERAL_EXPENSE, quarterId ? { quarterId } : {});
  return NextResponse.json({ expenses: records, totalAmount });
});

export const POST = route('Đã có lỗi xảy ra', async (req) => {
  const user = await requireManager();
  const body = await parseJsonBody(req, generalExpenseSchema);
  const expense = await createGeneralExpense(body, user, requestIdOf(req));
  return NextResponse.json({ success: true, expense }, { status: 201 });
});
