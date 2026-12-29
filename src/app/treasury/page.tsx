'use client';

import React, { use, useCallback, useState } from 'react';
import { Plus } from 'lucide-react';
import { useConfirm } from '@/components/confirm';
import { LinkButton } from '@/components/LinkButton';
import { MorphFilterTabs, type MorphTabItem } from '@/components/motion';
import { Navbar } from '@/components/Navbar';
import { requestJson } from '@/components/quarters/api';
import { TreasuryBodySkeleton } from '@/components/skeletons';
import { iconSize, mainClass, primaryButtonClass } from '@/components/styles';
import { BalanceSummary } from '@/components/treasury/BalanceSummary';
import { DebtsPanel, type PaymentWithOutstanding } from '@/components/treasury/DebtsPanel';
import { ExpensePanel } from '@/components/treasury/ExpensePanel';
import { LedgerPanel } from '@/components/treasury/LedgerPanel';
import {
  defaultQuarterId, entriesQuery, paymentsQuery, treasuryQuery,
  type DirectionFilter, type OnBehalfFilter, type PaymentFilter,
} from '@/components/treasury/money-format';
import { QuarterSelect } from '@/components/treasury/QuarterSelect';
import { useLatest } from '@/components/treasury/useLatest';
import { usePagedList } from '@/components/usePagedList';
import { Alert, PageHeader, StatusBadge } from '@/components/ui';
import type { AuthSessionUser } from '@/lib/auth';
import { LABELS } from '@/lib/labels';
import { isManager } from '@/lib/policy';
import type { PagedEntries, PagedPayments } from '@/lib/pagination';
import { isQuarterFrozen } from '@/lib/session-state';
import type { GeneralExpense, Quarter, TreasurySummary } from '@/lib/types';

type MoneyTab = 'DEBTS' | 'EXPENSES' | 'LEDGER';

const loadBase = async () => {
  const [{ user }, { quarters }] = await Promise.all([
    requestJson<{ user: AuthSessionUser | null }>('/api/auth/me'),
    requestJson<{ quarters: Quarter[] }>('/api/quarters'),
  ]);
  return { user, quarters };
};

const moneyTabs: MoneyTab[] = ['DEBTS', 'EXPENSES', 'LEDGER'];

export default function TreasuryPage({ searchParams }: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const query = use(searchParams);
  const [picked, setPicked] = useState(typeof query.quarterId === 'string' ? query.quarterId : '');
  const [tab, setTab] = useState<MoneyTab>(() => moneyTabs.find((item) => item === query.tab) ?? 'DEBTS');
  const [debtsOnBehalf, setDebtsOnBehalf] = useState<OnBehalfFilter>('ALL');
  const [ledgerOnBehalf, setLedgerOnBehalf] = useState<OnBehalfFilter>('ALL');
  const [direction, setDirection] = useState<DirectionFilter>('ALL');
  const [debtsDirection, setDebtsDirection] = useState<PaymentFilter>('ALL');
  const [ledgerSeen, setLedgerSeen] = useState<{ data: PagedEntries | null; quarterId: string }>({
    data: null,
    quarterId: '',
  });
  const confirm = useConfirm();

  const base = useLatest(loadBase);
  const currentUser = base.data?.user ?? null;
  const quarters = base.data?.quarters ?? [];
  const ready = base.data !== null;
  const canManage = currentUser ? isManager(currentUser) : false;
  const quarterId = quarters.some((item) => item.id === picked) ? picked : defaultQuarterId(quarters);
  const quarter = quarters.find((item) => item.id === quarterId);
  const isOpenQuarter = Boolean(quarter) && !isQuarterFrozen(quarter!);

  const loadOverview = useCallback(async () => {
    const withExpenses = canManage && Boolean(quarterId);
    const [summary, { expenses }, { payments }] = await Promise.all([
      requestJson<TreasurySummary>(treasuryQuery(quarterId)),
      withExpenses
        ? requestJson<{ expenses: GeneralExpense[] }>(`/api/expenses?quarterId=${encodeURIComponent(quarterId)}`)
        : Promise.resolve({ expenses: [] as GeneralExpense[] }),
      withExpenses
        ? requestJson<{ payments: PaymentWithOutstanding[] }>(`/api/payments?quarterId=${encodeURIComponent(quarterId)}`)
        : Promise.resolve({ payments: [] as PaymentWithOutstanding[] }),
    ]);
    return { quarterId, summary, expenses, payments };
  }, [quarterId, canManage]);

  const overview = useLatest(ready ? loadOverview : null);
  const ledger = usePagedList<PagedEntries>(
    ready && quarterId ? entriesQuery(quarterId, direction, ledgerOnBehalf) : null
  );
  const debts = usePagedList<PagedPayments>(ready ? paymentsQuery(debtsOnBehalf, debtsDirection) : null);

  if (ledger.data && !ledger.loading && !ledger.error && quarterId && ledgerSeen.data !== ledger.data) {
    setLedgerSeen({ data: ledger.data, quarterId });
  }

  const reload = () => Promise.all([base.reload(), overview.reload(), ledger.reload(), debts.reload()]);

  const current = overview.data?.quarterId === quarterId ? overview.data : null;
  const entryPage = quarterId && ledgerSeen.quarterId === quarterId ? ledger.data : null;
  const error = base.error || overview.error || debts.error;
  const loaded = current && debts.data && (!quarterId || entryPage || ledger.error);

  const activeTab = tab === 'EXPENSES' && base.data && !canManage ? 'DEBTS' : tab;

  const tabs: MorphTabItem<MoneyTab>[] = [
    { id: 'DEBTS', label: LABELS.debts },
    ...(canManage ? [{ id: 'EXPENSES' as const, label: LABELS.otherSpending }] : []),
    { id: 'LEDGER', label: LABELS.ledger },
  ];

  const expenseHref = (id: string) => `/treasury/expenses/${encodeURIComponent(id)}?quarterId=${encodeURIComponent(quarterId)}`;
  const actions = loaded && canManage && isOpenQuarter && (
    activeTab === 'EXPENSES' ? (
      <LinkButton href={expenseHref('new')} className={primaryButtonClass}>
        <Plus size={iconSize} />
        {LABELS.addExpense}
      </LinkButton>
    ) : activeTab === 'LEDGER' ? (
      <LinkButton href={`/treasury/income?quarterId=${encodeURIComponent(quarterId)}`} className={primaryButtonClass}>
        <Plus size={iconSize} />
        {LABELS.addIncome}
      </LinkButton>
    ) : undefined
  );

  return (
    <div className="min-h-dvh">
      <Navbar user={currentUser} />

      <main className={mainClass}>
        <PageHeader
          title="Quỹ Chung Của Nhóm"
          badge={<StatusBadge tone="neutral">Minh bạch 100%</StatusBadge>}
          description="Sổ quỹ chung xuyên suốt các quý, theo dõi biến động dòng tiền thực tế"
          toolbar={quarters.length > 0 ? (
            <QuarterSelect quarters={quarters} value={quarterId} onChange={setPicked} />
          ) : undefined}
          actions={actions}
        />

        {error && <Alert tone="danger">{error}</Alert>}

        {!loaded && !error && <TreasuryBodySkeleton tab={activeTab} withActions={canManage} />}

        {loaded && (
          <>
            <BalanceSummary summary={current.summary} />

            <MorphFilterTabs<MoneyTab> tabs={tabs} activeTab={activeTab} onTabChange={setTab} />

            {activeTab === 'DEBTS' && (
              <DebtsPanel
                payments={debts.data!.payments}
                counts={debts.data!.counts}
                pageInfo={debts.data!.pagination}
                onPageChange={debts.setPage}
                loading={debts.loading}
                filter={debtsDirection}
                onFilter={setDebtsDirection}
                quarters={quarters}
                canManage={canManage}
                onBehalf={debtsOnBehalf}
                onOnBehalf={setDebtsOnBehalf}
              />
            )}

            {activeTab === 'EXPENSES' && canManage && (
              <ExpensePanel
                formHref={expenseHref}
                expenses={current.expenses}
                payments={current.payments}
                canManage={isOpenQuarter}
                confirm={confirm}
                reload={reload}
              />
            )}

            {activeTab === 'LEDGER' && (
              <LedgerPanel
                summary={current.summary}
                entries={entryPage?.entries ?? []}
                pageInfo={entryPage?.pagination}
                onPageChange={ledger.setPage}
                loading={ledger.loading}
                error={ledger.error}
                direction={direction}
                onDirection={setDirection}
                onBehalf={ledgerOnBehalf}
                onOnBehalf={setLedgerOnBehalf}
                canManage={canManage && isOpenQuarter}
                confirm={confirm}
                reload={reload}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
