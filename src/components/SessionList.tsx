'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { DataTable, type DataColumn } from '@/components/DataTable';
import { formatDate } from '@/components/quarters/quarter-format';
import { Panel, StatusBadge } from '@/components/ui';
import { iconSize, sessionRowClass } from './styles';
import { formatMoney } from '@/lib/calculations';
import { LABELS } from '@/lib/labels';
import type { Pagination } from '@/lib/pagination';
import type { Session } from '@/lib/types';

function sessionStatusBadge(s: Session) {
  if (s.status === 'CANCELLED') return <StatusBadge tone="danger">{LABELS.cancelled}</StatusBadge>;
  return (
    <StatusBadge tone={s.isSettled ? 'neutral' : 'accent'}>
      {s.isSettled ? 'Đã quyết toán' : 'Đang mở'}
    </StatusBadge>
  );
}

function countPlayers(s: Session) {
  return s.participants?.filter((p) => p.attendanceStatus === 'ATTENDING').length || 0;
}

const sessionColumns: DataColumn<Session>[] = [
  {
    key: 'session',
    label: LABELS.session,
    className: 'tabular-nums',
    render: (s) => <span className="font-semibold text-ink">{s.sessionCode}</span>,
  },
  { key: 'date', label: LABELS.date, className: 'whitespace-nowrap tabular-nums', render: (s) => formatDate(s.sessionDate) },
  { key: 'time', label: LABELS.time, className: 'whitespace-nowrap tabular-nums', render: (s) => `${s.startTime} - ${s.endTime}` },
  { key: 'court', label: LABELS.court, className: '[overflow-wrap:anywhere]', render: (s) => s.venueName || 'Sân cầu lông' },
  { key: 'players', label: LABELS.players, align: 'end', className: 'tabular-nums whitespace-nowrap', render: countPlayers },
  {
    key: 'total',
    label: LABELS.sessionTotalCost,
    align: 'end',
    className: 'tabular-nums whitespace-nowrap',
    render: (s) => formatMoney(s.totalExpense),
  },
  { key: 'status', label: LABELS.status, render: sessionStatusBadge },
];

function SessionRows({ sessions }: { sessions: Session[] }) {
  return (
    <div className="divide-y divide-line">
      {sessions.map((s) => (
        <Link
          key={s.id}
          href={`/sessions/${s.id}`}
          className={`${sessionRowClass} rounded-lg hover:bg-subtle focus-visible:outline-offset-[-2px]`}
        >
          <div className="min-w-0 sm:flex-1">
            <div className="text-sm font-semibold leading-snug text-ink tabular-nums">
              {s.sessionDate}{' '}
              <span className="whitespace-nowrap font-normal text-muted">
                • {s.startTime} - {s.endTime}
              </span>
            </div>
            <div className="mt-0.5 text-xs text-muted [overflow-wrap:anywhere]">
              Buổi {s.sessionCode} • {s.venueName || 'Sân cầu lông'}
            </div>
          </div>

          <div className="justify-self-end text-right sm:order-3">
            {sessionStatusBadge(s)}
          </div>

          <div className="col-span-2 flex min-w-0 justify-between gap-2 sm:order-2 sm:flex-col sm:items-end sm:gap-0.5">
            <span className="order-2 text-right text-sm font-semibold leading-snug text-ink tabular-nums sm:order-none">
              {formatMoney(s.totalExpense)}
            </span>
            <span className="text-xs text-muted tabular-nums">
              {countPlayers(s)} người chơi
            </span>
          </div>

          <ChevronRight size={iconSize} className="hidden shrink-0 text-muted sm:order-4 sm:block" />
        </Link>
      ))}
    </div>
  );
}

export function SessionList({ label, sessions, embedded, pageInfo, onPageChange, loading }: {
  label: string;
  sessions: Session[];
  embedded?: boolean;
  pageInfo?: Pagination;
  onPageChange?: (page: number) => void;
  loading?: boolean;
}) {
  return (
    <DataTable
      label={label}
      columns={sessionColumns}
      rows={sessions}
      rowKey={(s) => s.id}
      rowHref={(s) => `/sessions/${s.id}`}
      embedded={embedded}
      pageInfo={pageInfo}
      onPageChange={onPageChange}
      loading={loading}
    >
      {(visible) => (embedded
        ? <SessionRows sessions={visible} />
        : <Panel flush><SessionRows sessions={visible} /></Panel>)}
    </DataTable>
  );
}
