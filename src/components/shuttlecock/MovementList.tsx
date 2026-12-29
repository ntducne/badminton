'use client';

import React from 'react';
import { DataTable, type DataColumn } from '@/components/DataTable';
import { vietnamDate } from '@/components/treasury/money-format';
import { Panel, StatusBadge } from '@/components/ui';
import { LABELS } from '@/lib/labels';
import type { PagedMovements } from '@/lib/pagination';

type Movement = PagedMovements['movements'][number];

function QuantityBadge({ quantity }: { quantity: number }) {
  return (
    <StatusBadge
      tone={quantity >= 0 ? 'success' : 'danger'}
      className="font-semibold tabular-nums shrink-0"
    >
      {quantity >= 0 ? '+' : ''}
      {quantity} quả
    </StatusBadge>
  );
}

export function MovementList({ movements, pageInfo, onPageChange, loading }: {
  movements: Movement[];
  pageInfo: PagedMovements['pagination'];
  onPageChange: (page: number) => void;
  loading: boolean;
}) {
  const columns: DataColumn<Movement>[] = [
    {
      key: 'type',
      label: LABELS.type,
      className: '[overflow-wrap:anywhere]',
      render: (movement) => <span className="font-semibold">{movement.type}</span>,
    },
    {
      key: 'batch',
      label: LABELS.batch,
      className: '[overflow-wrap:anywhere]',
      render: (movement) => movement.brandName ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{movement.brandName}</span>
          {movement.batchCode && <StatusBadge tone="neutral" className="font-mono">{movement.batchCode}</StatusBadge>}
        </div>
      ) : movement.batchCode ?? movement.batchId,
    },
    {
      key: 'date',
      label: LABELS.date,
      className: 'whitespace-nowrap tabular-nums',
      render: (movement) => vietnamDate(movement.createdAt),
    },
    {
      key: 'quantity',
      label: LABELS.quantity,
      align: 'end',
      className: 'tabular-nums whitespace-nowrap',
      render: (movement) => <QuantityBadge quantity={movement.quantity} />,
    },
    {
      key: 'reason',
      label: LABELS.reason,
      className: '[overflow-wrap:anywhere]',
      render: (movement) => movement.reason || '',
    },
    {
      key: 'recordedBy',
      label: LABELS.recordedBy,
      className: '[overflow-wrap:anywhere]',
      render: (movement) => movement.createdByName,
    },
  ];

  return (
    <DataTable
      label="Sổ biến động kho" columns={columns} rows={movements} rowKey={(movement) => movement.id}
      pageInfo={pageInfo} onPageChange={onPageChange} loading={loading}
    >
      {(visible) => (
        <Panel flush>
          <div className="divide-y divide-line">
            {visible.map((movement) => (
              <div key={movement.id} className="min-w-0 space-y-1 px-3.5 py-2.5">
                <div className="flex min-w-0 items-start justify-between gap-x-3">
                  <strong className="min-w-0 text-sm font-semibold [overflow-wrap:anywhere]">
                    {movement.type}
                  </strong>
                  <QuantityBadge quantity={movement.quantity} />
                </div>
                <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs text-muted">
                  <p className="min-w-0 [overflow-wrap:anywhere]">
                    {movement.reason || movement.sessionId || movement.batchId}
                  </p>
                  <time className="tabular-nums">{vietnamDate(movement.createdAt)}</time>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </DataTable>
  );
}
