import { NextResponse } from 'next/server';
import { cancelRecordSchema, parseJsonBody, updateGeneralExpenseSchema } from '@/lib/api-validation';
import { requestIdOf, requireManager, route } from '@/lib/http';
import { cancelSpend, GENERAL_EXPENSE, getSpend, updateSpend } from '@/lib/spend-service';
import type { GeneralExpense } from '@/lib/types';

export const GET = route<{ id: string }>('Đã có lỗi xảy ra', async (_req, { id }) => {
  await requireManager();
  return NextResponse.json({ expense: await getSpend<GeneralExpense>(GENERAL_EXPENSE, id) });
});

export const PUT = route<{ id: string }>('Đã có lỗi xảy ra', async (req, { id }) => {
  const user = await requireManager();
  const { version, ...changes } = await parseJsonBody(req, updateGeneralExpenseSchema);
  const expense = await updateSpend(GENERAL_EXPENSE, id, version, changes, user, requestIdOf(req));
  return NextResponse.json({ success: true, expense });
});

export const DELETE = route<{ id: string }>('Đã có lỗi xảy ra', async (req, { id }) => {
  const user = await requireManager();
  const { version, reason } = await parseJsonBody(req, cancelRecordSchema);
  const expense = await cancelSpend(GENERAL_EXPENSE, id, version, reason, user, requestIdOf(req));
  return NextResponse.json({ success: true, expense });
});
