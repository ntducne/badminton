'use client';

import React from 'react';
import Link from 'next/link';
import {
  Accordion,
  AccordionItem,
  Button,
  Tooltip,
} from '@heroui/react';
import { FileCode, User } from 'lucide-react';
import { DataTable, type DataColumn } from '@/components/DataTable';
import { controlSizeClass, iconSize, popoverClass, quietIconButtonClass } from '@/components/styles';
import { Panel, StatusBadge } from '@/components/ui';
import { LABELS } from '@/lib/labels';
import type { PagedAuditLogs } from '@/lib/pagination';
import type { AuditLog } from '@/lib/types';

const timestampFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function vietnamDateTime(createdAt: string): string {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return createdAt;
  const parts = Object.fromEntries(timestampFormat.formatToParts(date).map((part) => [part.type, part.value]));
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}:${parts.second}`;
}

function hasDiff(log: AuditLog): boolean {
  return Boolean(log.oldData || log.newData);
}

export function RequestId({ log }: { log: AuditLog }) {
  return (
    <div className="min-w-0 font-mono text-xs leading-snug text-muted tabular-nums [overflow-wrap:anywhere]">
      Request ID: {log.requestId || 'legacy'}
    </div>
  );
}

export function DiffPayload({ log, className = '' }: { log: AuditLog; className?: string }) {
  return (
    <pre className={`min-w-0 rounded-lg bg-subtle px-3.5 py-2.5 font-mono text-xs leading-relaxed whitespace-pre-wrap text-ink tabular-nums [overflow-wrap:anywhere] ${className}`}>
      {JSON.stringify({ oldData: log.oldData, newData: log.newData }, null, 2)}
    </pre>
  );
}

export function AuditList({ logs, pageInfo, onPageChange, loading }: {
  logs: AuditLog[];
  pageInfo: PagedAuditLogs['pagination'];
  onPageChange: (page: number) => void;
  loading: boolean;
}) {
  const columns: DataColumn<AuditLog>[] = [
    {
      key: 'action',
      label: LABELS.action,
      className: '[overflow-wrap:anywhere]',
      render: (log) => <span className="font-semibold">{log.action}</span>,
    },
    {
      key: 'timestamp',
      label: LABELS.timestamp,
      className: 'whitespace-nowrap tabular-nums',
      render: (log) => vietnamDateTime(log.createdAt),
    },
    {
      key: 'entity',
      label: LABELS.entity,
      className: '[overflow-wrap:anywhere]',
      render: (log) => (
        <div className="font-mono">
          <div>{log.entityType}</div>
          <div className="text-xs text-muted">{log.entityId}</div>
        </div>
      ),
    },
    {
      key: 'user',
      label: LABELS.users,
      className: '[overflow-wrap:anywhere]',
      render: (log) => log.userName,
    },
    {
      key: 'reason',
      label: LABELS.reason,
      className: '[overflow-wrap:anywhere]',
      render: (log) => log.reason || '',
    },
    {
      key: 'detail',
      label: '',
      align: 'end',
      render: (log) => hasDiff(log) && (
        <div className="flex justify-end">
          <Tooltip content="Chi tiết thay đổi" classNames={{ content: popoverClass }}>
            <Button
              as={Link}
              href={`/audit/${encodeURIComponent(log.id)}`}
              isIconOnly
              size="sm"
              variant="light"
              aria-label="Chi tiết thay đổi"
              className={quietIconButtonClass}
            >
              <FileCode size={iconSize} />
            </Button>
          </Tooltip>
        </div>
      ),
    },
  ];

  return (
    <DataTable
      label="Nhật Ký Kiểm Toán" columns={columns} rows={logs} rowKey={(log) => log.id}
      pageInfo={pageInfo} onPageChange={onPageChange} loading={loading}
    >
      {(visible) => (
        <Panel flush>
          <div className="divide-y divide-line">
            {visible.map((log) => (
              <div key={log.id} className="min-w-0 space-y-1.5 px-3.5 py-2.5">
                <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <strong className="min-w-0 text-sm font-semibold [overflow-wrap:anywhere]">{log.action}</strong>
                  <time className="text-xs text-muted tabular-nums [overflow-wrap:anywhere]">
                    {vietnamDateTime(log.createdAt)}
                  </time>
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                  <StatusBadge tone="neutral" icon={<User size={iconSize} className="text-muted" />}>
                    {log.userName}
                  </StatusBadge>
                  <p className="min-w-0 text-xs leading-snug text-muted [overflow-wrap:anywhere]">
                    Đối tượng: <span className="font-mono font-medium text-ink">{log.entityType}</span> • ID: <span className="font-mono">{log.entityId}</span>
                  </p>
                </div>

                {log.reason && (
                  <p className="text-sm leading-snug [overflow-wrap:anywhere]">
                    <strong className="font-semibold">Lý do:</strong> {log.reason}
                  </p>
                )}
                <RequestId log={log} />

                {hasDiff(log) && (
                  <Accordion variant="light" className="px-0">
                    <AccordionItem
                      key="details"
                      aria-label="Chi tiết thay đổi"
                      title={(
                        <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-accent">
                          <FileCode size={iconSize} className="shrink-0" />
                          <span>Chi tiết thay đổi (Diff payload)</span>
                        </span>
                      )}
                      classNames={{
                        base: 'px-0',
                        trigger: `${controlSizeClass} rounded-lg px-0 py-1.5`,
                        content: 'pb-1 pt-0',
                      }}
                    >
                      <DiffPayload log={log} className="max-h-60 overflow-auto" />
                    </AccordionItem>
                  </Accordion>
                )}
              </div>
            ))}
          </div>
        </Panel>
      )}
    </DataTable>
  );
}
