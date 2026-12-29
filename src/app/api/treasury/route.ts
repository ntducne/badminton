import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { createAdjustment, reverseTreasuryEntry } from '@/lib/finance-service';
import { ledgerQuerySchema, parseJsonBody, parseQuery, treasuryActionSchema } from '@/lib/api-validation';
import { errorResponse, requestIdOf, requireManager, requireUser } from '@/lib/http';
import { filterEntries, ledgerTotals } from '@/lib/ledger-filters';
import { paymentOutstanding } from '@/lib/payment-math';
import { visibleEntries, visiblePayments } from '@/lib/policy';
import { openingBalance } from '@/lib/quarter-maths';
import type { Payment, Quarter, TreasuryEntry } from '@/lib/types';

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const query = parseQuery(req.url, ledgerQuerySchema);
    const db = await getDb();
    const { searchParams } = new URL(req.url);
    const requestedQuarterId = searchParams.get('quarterId');
    const activeQuarter = requestedQuarterId
      ? null
      : await db.collection<Quarter>('quarters').findOne({ status: 'ACTIVE' });
    let quarter = activeQuarter;
    if (!quarter && requestedQuarterId) {
      quarter = await db.collection<Quarter>('quarters').findOne({ id: requestedQuarterId });
    }
    if (!quarter) {
      quarter = await db.collection<Quarter>('quarters').findOne(
        { status: { $in: ['ACTIVE', 'SETTLED', 'PLANNING'] } },
        { sort: { createdAt: -1 } }
      ) || await db.collection<Quarter>('quarters').findOne({}, { sort: { createdAt: -1 } });
    }
    const quarterId = requestedQuarterId || quarter?.id || '';

    if (!quarterId) {
      return NextResponse.json({
        quarterName: 'Chưa có quý',
        startingBalance: 0,
        totalMemberPaid: 0,
        totalGuestRevenue: 0,
        totalSessionsExpense: 0,
        totalAdvancedByMembers: 0,
        currentFundBalance: 0,
        totalIncome: 0,
        totalExpense: 0,
        totalReceivable: 0,
        totalPayable: 0,
        incomeByType: {},
        expenseByType: {},
        recentLogs: [],
      });
    }
    const [entries, allPayments, quarters, ledger] = await Promise.all([
      db.collection<TreasuryEntry>('treasury')
        .find({ quarterId, status: 'POSTED' }, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .toArray(),
      db.collection<Payment>('payments')
        .find({ quarterId }, { projection: { _id: 0 } })
        .toArray(),
      db.collection<Quarter>('quarters').find({}).toArray(),
      db.collection<TreasuryEntry>('treasury').find({ status: 'POSTED' }).toArray(),
    ]);
    const payments = allPayments.filter((payment) => payment.status !== 'CANCELLED' && payment.status !== 'REFUNDED');

    const { incomeByType, expenseByType, totalIncome, totalExpense } = ledgerTotals(entries);

    const totalReceivable = payments
      .filter((payment) => payment.direction === 'RECEIVABLE')
      .reduce((sum, payment) => sum + paymentOutstanding(payment), 0);
    const totalPayable = payments
      .filter((payment) => payment.direction === 'PAYABLE')
      .reduce((sum, payment) => sum + paymentOutstanding(payment), 0);
    const startingBalance = openingBalance(quarters, ledger, quarterId);
    const ownPaymentIds = new Set(visiblePayments(allPayments, user).map((payment) => payment.id));
    const listed = filterEntries(visibleEntries(entries, ownPaymentIds, user), allPayments, {
      type: query.type,
      direction: query.direction,
      from: query.from,
      to: query.to,
      userId: query.userId,
      onBehalf: query.onBehalf,
    });
    const sumOf = (direction: 'IN' | 'OUT') => listed
      .filter((entry) => entry.direction === direction)
      .reduce((sum, entry) => sum + entry.amount, 0);

    return NextResponse.json({
      quarterName: quarter?.name || 'Quý hiện tại',
      startingBalance,
      totalMemberPaid: (incomeByType.QUARTER_FEE || 0) - (expenseByType.QUARTER_FEE || 0),
      totalGuestRevenue: incomeByType.GUEST_PAYMENT || 0,
      totalSessionsExpense: totalExpense,
      totalAdvancedByMembers: totalPayable,
      currentFundBalance: startingBalance + totalIncome - totalExpense,
      totalIncome,
      totalExpense,
      totalReceivable,
      totalPayable,
      incomeByType,
      expenseByType,
      recentLogs: listed.slice(0, 100),
      filteredTotals: { income: sumOf('IN'), expense: sumOf('OUT') },
    });
  } catch (error: unknown) {
    return errorResponse(error, 'Lỗi tải thông tin quỹ chung');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireManager();
    const body = await parseJsonBody(req, treasuryActionSchema);
    const requestId = requestIdOf(req);
    const entry = body.action === 'ADJUSTMENT'
      ? await createAdjustment(body.quarterId, body.amount, body.direction, body.description, user, requestId)
      : await reverseTreasuryEntry(body.entryId, body.description, user, requestId);
    return NextResponse.json({ success: true, entry });
  } catch (error: unknown) {
    return errorResponse(error, 'Lỗi cập nhật sổ quỹ');
  }
}
