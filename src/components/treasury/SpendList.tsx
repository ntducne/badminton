'use client';

import React from 'react';
import { DataTable, type DataColumn } from '@/components/DataTable';
import { RowActions } from '@/components/quarters/fields';
import { Panel, StatusBadge } from '@/components/ui';
import { formatMoney } from '@/lib/calculations';
import { LABELS } from '@/lib/labels';
import type { Payment, SpendRecord } from '@/lib/types';
import { fundingBadge, sortSpend } from './money-format';

function FundingBadge({ record, payments }: { record: SpendRecord; payments: Payment[] }) {
  const cancelled = record.status === 'CANCELLED';
  return (
    <StatusBadge
      tone={cancelled ? 'neutral' : record.isPaidFromTreasury ? 'accent' : 'warning'}
      className="whitespace-normal"
    >
      {cancelled ? LABELS.cancelled : fundingBadge(record, payments)}
    </StatusBadge>
  );
}

function Notes({ record }: { record: SpendRecord }) {
  return (
    <>
      {record.notes && <span className="block text-xs leading-snug text-muted [overflow-wrap:anywhere]">{record.notes}</span>}
      {record.status === 'CANCELLED' && record.cancelReason && (
        <span className="block text-xs leading-snug text-muted [overflow-wrap:anywhere]">{record.cancelReason}</span>
      )}
    </>
  );
}

function Amount({ record }: { record: SpendRecord }) {
  return (
    <span
      className={`text-sm font-semibold tabular-nums ${record.status === 'CANCELLED' ? 'line-through text-muted' : 'text-ink'}`}
    >
      {formatMoney(record.amount)}
    </span>
  );
}

export function SpendList<T extends SpendRecord>({
  label, leadingColumns, records, payments, emptyText, titleOf, dateOf, canManage, busy, onEdit, onCancel,
}: {
  label: string;
  leadingColumns: DataColumn<T>[];
  records: T[];
  payments: Payment[];
  emptyText: string;
  titleOf: (record: T) => string;
  dateOf: (record: T) => string;
  canManage: boolean;
  busy: boolean;
  onEdit: (record: T) => void;
  onCancel: (record: T) => void;
}) {
  const actions = (record: T) => record.status !== 'CANCELLED' && (
    <div className="flex items-center gap-1 shrink-0">
      <RowActions onEdit={() => onEdit(record)} onDelete={() => onCancel(record)} isDisabled={busy} />
    </div>
  );

  if (records.length === 0) {
    return (
      <Panel flush>
        <p className="px-3.5 py-3 text-sm text-muted">{emptyText}</p>
      </Panel>
    );
  }

  const columns: DataColumn<T>[] = [
    ...leadingColumns,
    {
      key: 'fundingSource',
      label: LABELS.fundingSource,
      render: (record) => <FundingBadge record={record} payments={payments} />,
    },
    {
      key: 'notes',
      label: LABELS.notes,
      className: '[overflow-wrap:anywhere]',
      render: (record) => <Notes record={record} />,
    },
    {
      key: 'amount',
      label: LABELS.amount,
      align: 'end',
      className: 'tabular-nums whitespace-nowrap',
      render: (record) => <Amount record={record} />,
    },
  ];
  if (canManage) {
    columns.push({
      key: 'actions',
      label: '',
      align: 'end',
      className: 'whitespace-nowrap',
      render: (record) => <div className="flex justify-end">{actions(record)}</div>,
    });
  }
  const rows = sortSpend(records);

  return (
    <DataTable label={label} columns={columns} rows={rows} rowKey={(record) => record.id}>
      {(visible) => (
        <Panel flush>
          <div className="divide-y divide-line">
            {visible.map((record) => (
              <div key={record.id} className="min-w-0 space-y-1.5 px-3.5 py-2.5">
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                  <span className="min-w-0 flex-1 text-sm font-semibold text-ink [overflow-wrap:anywhere]">{titleOf(record)}</span>
                  <div className="min-w-0 text-right"><Amount record={record} /></div>
                </div>
                <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1.5">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-xs text-muted tabular-nums">{dateOf(record)}</span>
                      <FundingBadge record={record} payments={payments} />
                    </div>
                    <Notes record={record} />
                  </div>
                  {canManage && actions(record)}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </DataTable>
  );
}
