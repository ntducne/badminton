import { NextResponse } from 'next/server';
import type { Filter } from 'mongodb';
import { pagedEntriesQuerySchema, parseQuery } from '@/lib/api-validation';
import { getDb } from '@/lib/db';
import { findPage } from '@/lib/find-page';
import { requireUser, route } from '@/lib/http';
import { entryFilter, ownPaymentFilter, restrictedPaymentFilter } from '@/lib/list-filters';
import type { Payment, TreasuryEntry } from '@/lib/types';

export const GET = route('Lỗi tải thông tin quỹ chung', async (req) => {
  const user = await requireUser();
  const { quarterId, page, pageSize, ...query } = parseQuery(req.url, pagedEntriesQuerySchema);
  const db = await getDb();
  const paymentIds = async (filter: Filter<Payment> | null) => (filter
    ? (await db.collection<Payment>('payments').find(filter, { projection: { _id: 0, id: 1 } }).toArray())
      .map((payment) => payment.id)
    : null);
  const filter = entryFilter(quarterId, query, await Promise.all([
    paymentIds(ownPaymentFilter(quarterId, user)),
    paymentIds(restrictedPaymentFilter(quarterId, query)),
  ]));

  const treasury = db.collection<TreasuryEntry>('treasury');
  const { items, pagination } = await findPage(treasury, filter, { createdAt: -1 }, { page, pageSize });
  const reversals = await treasury
    .find(
      { status: 'POSTED', reversesEntryId: { $in: items.map((entry) => entry.id) } },
      { projection: { _id: 0, reversesEntryId: 1 } }
    )
    .toArray();
  const reversed = new Set(reversals.map((entry) => entry.reversesEntryId));
  return NextResponse.json({
    entries: items.map((entry) => ({ ...entry, isReversed: reversed.has(entry.id) })),
    pagination,
  });
});
