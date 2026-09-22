import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { createAdjustment, FinanceError, paymentOutstanding, reverseTreasuryEntry } from '@/lib/finance-service';
import { parseJsonBody, RequestValidationError, treasuryActionSchema, validationErrorResponse } from '@/lib/api-validation';
import type { Payment, Quarter, TreasuryEntry, TreasuryEntryType } from '@/lib/types';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 });
    }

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
    const [entries, payments] = await Promise.all([
      db.collection<TreasuryEntry>('treasury')
        .find({ quarterId, status: 'POSTED' }, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .toArray(),
      db.collection<Payment>('payments')
        .find({ quarterId, status: { $nin: ['CANCELLED', 'REFUNDED'] } }, { projection: { _id: 0 } })
        .toArray(),
    ]);

    const incomeByType: Partial<Record<TreasuryEntryType, number>> = {};
    const expenseByType: Partial<Record<TreasuryEntryType, number>> = {};
    let totalIncome = 0;
    let totalExpense = 0;
    for (const entry of entries) {
      const target = entry.direction === 'IN' ? incomeByType : expenseByType;
      target[entry.type] = (target[entry.type] || 0) + entry.amount;
      if (entry.direction === 'IN') totalIncome += entry.amount;
      else totalExpense += entry.amount;
    }

    const totalReceivable = payments
      .filter((payment) => payment.direction === 'RECEIVABLE')
      .reduce((sum, payment) => sum + paymentOutstanding(payment), 0);
    const totalPayable = payments
      .filter((payment) => payment.direction === 'PAYABLE')
      .reduce((sum, payment) => sum + paymentOutstanding(payment), 0);
    const startingBalance = quarter?.startingBalance || 0;

    return NextResponse.json({
      quarterName: quarter?.name || 'Quý hiện tại',
      startingBalance,
      totalMemberPaid: incomeByType.QUARTER_FEE || 0,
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
      recentLogs: entries.slice(0, 100),
    });
  } catch (error: unknown) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Lỗi tải thông tin quỹ chung' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 });
    const body = await parseJsonBody(req, treasuryActionSchema);
    const requestId = req.headers.get('x-request-id') || crypto.randomUUID();
    const entry = body.action === 'ADJUSTMENT'
      ? await createAdjustment(body.quarterId, body.amount, body.direction, body.description, user, requestId)
      : await reverseTreasuryEntry(body.entryId, body.description, user, requestId);
    return NextResponse.json({ success: true, entry });
  } catch (error: unknown) {
    if (error instanceof RequestValidationError) return validationErrorResponse(error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Lỗi cập nhật sổ quỹ' },
      { status: error instanceof FinanceError ? error.status : 500 }
    );
  }
}
