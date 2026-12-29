'use client';

import React from 'react';
import Link from 'next/link';
import { DataTable, type DataColumn } from '@/components/DataTable';
import { EmptyState, Panel, StatusBadge } from '@/components/ui';
import { LABELS } from '@/lib/labels';
import type { Quarter, QuarterRow } from '@/lib/types';
import { formatDate, formatRange, QUARTER_STATUS } from './quarter-format';

function QuarterBadge({ quarter }: { quarter: Quarter }) {
  return <StatusBadge tone={QUARTER_STATUS[quarter.status].tone}>{QUARTER_STATUS[quarter.status].label}</StatusBadge>;
}

const quarterColumns: DataColumn<QuarterRow>[] = [
  {
    key: 'quarter',
    label: LABELS.quarter,
    className: '[overflow-wrap:anywhere]',
    render: (quarter) => <span className="font-semibold text-accent">{quarter.name}</span>,
  },
  { key: 'status', label: LABELS.status, render: (quarter) => <QuarterBadge quarter={quarter} /> },
  { key: 'start', label: LABELS.startDate, className: 'whitespace-nowrap tabular-nums', render: (quarter) => formatDate(quarter.startDate) },
  { key: 'end', label: LABELS.endDate, className: 'whitespace-nowrap tabular-nums', render: (quarter) => formatDate(quarter.endDate) },
  { key: 'sessions', label: LABELS.sessionTotal, align: 'end', className: 'tabular-nums', render: (quarter) => quarter.sessionCount },
  { key: 'members', label: LABELS.members, align: 'end', className: 'tabular-nums', render: (quarter) => quarter.memberCount },
];

export function QuarterList({ quarters }: { quarters: QuarterRow[] }) {
  if (quarters.length === 0) {
    return <EmptyState><p>{LABELS.noQuarters}</p></EmptyState>;
  }
  return (
    <DataTable
      label={LABELS.fixedQuarters}
      columns={quarterColumns}
      rows={quarters}
      rowKey={(quarter) => quarter.id}
      rowHref={(quarter) => `/quarters/${quarter.id}`}
    >
      {(visible) => (
        <Panel flush>
          <div className="divide-y divide-line">
            {visible.map((quarter) => (
              <Link
                key={quarter.id}
                href={`/quarters/${quarter.id}`}
                className="block min-h-11 min-w-0 space-y-1.5 px-3.5 py-2.5 first:rounded-t-lg last:rounded-b-lg hover:bg-subtle focus-visible:outline-offset-[-2px]"
              >
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                  <span className="min-w-0 text-sm font-semibold text-accent [overflow-wrap:anywhere]">{quarter.name}</span>
                  <QuarterBadge quarter={quarter} />
                </div>
                <span className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs leading-snug text-muted tabular-nums">
                  <span>{formatRange(quarter.startDate, quarter.endDate)}</span>
                  <span>{`${LABELS.sessionTotal}: ${quarter.sessionCount} • ${LABELS.members}: ${quarter.memberCount}`}</span>
                </span>
              </Link>
            ))}
          </div>
        </Panel>
      )}
    </DataTable>
  );
}
