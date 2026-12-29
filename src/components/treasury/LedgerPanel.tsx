'use client';

import React from 'react';
import { DataTable, type DataColumn } from '@/components/DataTable';
import type { Confirm } from '@/components/confirm';
import { MorphFilterTabs, type MorphTabItem } from '@/components/motion';
import { requestJson, useSubmit } from '@/components/quarters/api';
import { RowActions } from '@/components/quarters/fields';
import { Alert, EmptyState, Panel, SectionHeader, StatusBadge } from '@/components/ui';
import { formatMoney } from '@/lib/calculations';
import { LABELS } from '@/lib/labels';
import type { PagedEntries } from '@/lib/pagination';
import type { TreasuryDirection, TreasuryEntry, TreasurySummary } from '@/lib/types';
import {
  breakdownLines, canReverse, entrySubtitle, entryTypeName, reverseBody, vietnamDate,
  type DirectionFilter, type OnBehalfFilter,
} from './money-format';
import { onBehalfTabs } from './onBehalfTabs';

type LedgerEntry = PagedEntries['entries'][number];

const directionTabs: MorphTabItem<DirectionFilter>[] = [
  { id: 'ALL', label: LABELS.all },
  { id: 'IN', label: LABELS.income },
  { id: 'OUT', label: LABELS.spending },
];

function Breakdown({ summary, direction }: { summary: TreasurySummary; direction: TreasuryDirection }) {
  const income = direction === 'IN';
  const lines = breakdownLines(income ? summary.incomeByType : summary.expenseByType, direction);
  return (
    <section className="min-w-0 space-y-2 p-3.5 sm:p-4">
      <SectionHeader title={income ? LABELS.income : LABELS.spending}>
        <span className={`text-sm font-semibold tabular-nums ${income ? 'text-success' : 'text-danger'}`}>
          {formatMoney(income ? summary.totalIncome : summary.totalExpense)}
        </span>
      </SectionHeader>
      <ul className="space-y-1">
        {lines.map((line) => (
          <li key={line.type} className="flex min-w-0 justify-between gap-3 text-sm">
            <span className="min-w-0 text-muted [overflow-wrap:anywhere]">{line.label}</span>
            <span className="shrink-0 text-right font-medium tabular-nums">{formatMoney(line.amount)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function LedgerPanel({
  summary, entries, pageInfo, onPageChange, loading, error, direction, onDirection, onBehalf, onOnBehalf, canManage, confirm, reload,
}: {
  summary: TreasurySummary;
  entries: LedgerEntry[];
  pageInfo?: PagedEntries['pagination'];
  onPageChange: (page: number) => void;
  loading: boolean;
  error: string;
  direction: DirectionFilter;
  onDirection: (value: DirectionFilter) => void;
  onBehalf: OnBehalfFilter;
  onOnBehalf: (value: OnBehalfFilter) => void;
  canManage: boolean;
  confirm: Confirm;
  reload: () => Promise<unknown>;
}) {
  const { saving, submit } = useSubmit(reload);

  const reverse = async (entry: TreasuryEntry) => {
    const { confirmed, reason } = await confirm({
      message: LABELS.confirmCancelRecord(entry.description),
      reasonLabel: LABELS.cancelReason,
      tone: 'danger',
    });
    if (!confirmed) return;
    await submit(async () => {
      await requestJson('/api/treasury', 'POST', reverseBody(entry.id, reason ?? ''));
      await reload();
    }, true);
  };

  const entryActions = (entry: LedgerEntry) => canReverse(entry) && (
    <RowActions onDelete={() => reverse(entry)} isDisabled={saving} />
  );

  const amountColumn = (key: TreasuryDirection, label: string, tone: string): DataColumn<LedgerEntry> => ({
    key,
    label,
    align: 'end',
    className: 'tabular-nums whitespace-nowrap',
    render: (entry) => entry.direction === key && (
      <span className={`font-semibold ${tone}`}>{formatMoney(entry.amount)}</span>
    ),
  });

  const columns: DataColumn<LedgerEntry>[] = [
    {
      key: 'content',
      label: LABELS.content,
      className: '[overflow-wrap:anywhere]',
      render: (entry) => <span className="font-medium">{entry.description}</span>,
    },
    {
      key: 'date',
      label: LABELS.date,
      className: 'whitespace-nowrap tabular-nums',
      render: (entry) => vietnamDate(entry.createdAt),
    },
    { key: 'type', label: LABELS.type, render: (entry) => entryTypeName(entry.type, entry.direction) },
    {
      key: 'recordedBy',
      label: LABELS.recordedBy,
      className: '[overflow-wrap:anywhere]',
      render: (entry) => entry.createdByName,
    },
    amountColumn('IN', LABELS.income, 'text-success'),
    amountColumn('OUT', LABELS.spending, 'text-danger'),
  ];
  if (canManage) {
    columns.push({
      key: 'actions',
      label: '',
      align: 'end',
      className: 'whitespace-nowrap',
      render: (entry) => <div className="flex justify-end">{entryActions(entry)}</div>,
    });
  }

  return (
    <div className="min-w-0 space-y-4">
      <section className="min-w-0 space-y-2.5">
        <SectionHeader title="Lịch sử thu chi quỹ">
          <StatusBadge tone="neutral">Tự động đối soát</StatusBadge>
        </SectionHeader>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <MorphFilterTabs<DirectionFilter> tabs={directionTabs} activeTab={direction} onTabChange={onDirection} />
          <MorphFilterTabs<OnBehalfFilter> tabs={onBehalfTabs} activeTab={onBehalf} onTabChange={onOnBehalf} />
        </div>

        {error ? (
          <Alert tone="danger">{error}</Alert>
        ) : entries.length > 0 ? (
          <DataTable
            label="Lịch sử thu chi quỹ" columns={columns} rows={entries} rowKey={(entry) => entry.id}
            pageInfo={pageInfo} onPageChange={onPageChange} loading={loading}
          >
            {(visible) => (
              <Panel flush>
                <div className="divide-y divide-line">
                  {visible.map((entry) => (
                    <div key={entry.id} className="min-w-0 space-y-1 px-3.5 py-2.5">
                      <div className="flex items-start justify-between gap-x-3">
                        <span className="min-w-0 text-sm font-semibold [overflow-wrap:anywhere]">{entry.description}</span>
                        <span className={`shrink-0 text-right text-sm font-semibold tabular-nums ${entry.direction === 'IN' ? 'text-success' : 'text-danger'}`}>
                          {entry.direction === 'IN' ? `+${formatMoney(entry.amount)}` : `-${formatMoney(entry.amount)}`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-x-3">
                        <span className="min-w-0 text-xs leading-snug text-muted tabular-nums [overflow-wrap:anywhere]">{entrySubtitle(entry)}</span>
                        {canManage && entryActions(entry)}
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>
            )}
          </DataTable>
        ) : !loading && (
          <EmptyState>Chưa có giao dịch quỹ phát sinh gần đây.</EmptyState>
        )}
      </section>

      <Panel flush>
        <div className="grid min-w-0 divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <Breakdown summary={summary} direction="IN" />
          <Breakdown summary={summary} direction="OUT" />
        </div>
      </Panel>
    </div>
  );
}
