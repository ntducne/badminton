'use client';

import React, { useId } from 'react';
import { Button, Progress } from '@heroui/react';
import { AlertTriangle, Wrench } from 'lucide-react';
import { DataTable, type DataColumn } from '@/components/DataTable';
import { formatDate } from '@/components/quarters/quarter-format';
import { iconButtonClass, iconSize, quietIconButtonClass } from '@/components/styles';
import { Panel, StatusBadge } from '@/components/ui';
import { formatMoney } from '@/lib/calculations';
import { LABELS } from '@/lib/labels';
import type { ShuttlecockBatch } from '@/lib/types';

type AdjustHandler = (batch: ShuttlecockBatch, action: 'DAMAGED' | 'ADJUSTMENT') => void;

function stockRatio(batch: ShuttlecockBatch): number {
  return batch.totalBalls > 0
    ? Math.max(0, Math.min(100, (batch.remainingBalls / batch.totalBalls) * 100))
    : 0;
}

function BatchName({ batch }: { batch: ShuttlecockBatch }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      <span className="min-w-0 text-sm font-semibold text-ink [overflow-wrap:anywhere]">
        {batch.brandName}
      </span>
      <StatusBadge tone="neutral" className="font-mono">
        {batch.batchCode}
      </StatusBadge>
    </div>
  );
}

function UnitPrice({ batch }: { batch: ShuttlecockBatch }) {
  return (
    <span className="font-semibold text-ink tabular-nums">
      <span className="whitespace-nowrap">{formatMoney(batch.pricePerTube)} / ống</span>{' '}
      <span className="whitespace-nowrap">(~{formatMoney(batch.pricePerBall)} / quả)</span>
    </span>
  );
}

function StockLevel({ batch, showLabel = false }: { batch: ShuttlecockBatch; showLabel?: boolean }) {
  const labelId = useId();
  const ratio = stockRatio(batch);
  const tone = batch.remainingBalls === 0
    ? { text: 'text-danger', indicator: 'bg-danger' }
    : ratio <= 25
      ? { text: 'text-warning', indicator: 'bg-warning' }
      : { text: 'text-ink', indicator: 'bg-muted' };

  return (
    <div className="ml-auto min-w-0 max-w-32 space-y-1 tabular-nums">
      <div id={labelId} className="text-xs text-muted [overflow-wrap:anywhere]">
        {showLabel && <span className="mr-1.5">Còn lại</span>}
        <span className={`text-sm font-semibold ${tone.text}`}>
          {batch.remainingBalls} / {batch.totalBalls}
        </span>{' '}
        quả
      </div>
      <Progress
        aria-hidden="true"
        aria-labelledby={labelId}
        value={ratio}
        disableAnimation
        classNames={{
          track: 'h-1.5 rounded-lg bg-subtle',
          indicator: tone.indicator,
        }}
      />
    </div>
  );
}

function BatchActions({ batch, onAdjust }: { batch: ShuttlecockBatch; onAdjust: AdjustHandler }) {
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <Button
        isIconOnly
        size="sm"
        variant="flat"
        className={`${iconButtonClass} bg-warning-soft text-warning`}
        title="Ghi nhận hỏng/mất"
        onPress={() => onAdjust(batch, 'DAMAGED')}
      >
        <AlertTriangle size={iconSize} />
      </Button>
      <Button
        isIconOnly
        size="sm"
        variant="light"
        className={quietIconButtonClass}
        title="Kiểm kê"
        onPress={() => onAdjust(batch, 'ADJUSTMENT')}
      >
        <Wrench size={iconSize} />
      </Button>
    </div>
  );
}

export function BatchList({ batches, isAdmin, onAdjust }: {
  batches: ShuttlecockBatch[];
  isAdmin: boolean;
  onAdjust: AdjustHandler;
}) {
  const columns: DataColumn<ShuttlecockBatch>[] = [
    {
      key: 'batch',
      label: LABELS.batch,
      className: '[overflow-wrap:anywhere]',
      render: (b) => (
        <div className="min-w-0 space-y-1">
          <BatchName batch={b} />
          {b.notes && <div className="text-xs leading-snug text-muted">{b.notes}</div>}
        </div>
      ),
    },
    {
      key: 'remaining',
      label: LABELS.remaining,
      align: 'end',
      className: 'tabular-nums',
      render: (b) => <StockLevel batch={b} />,
    },
    {
      key: 'purchaseDate',
      label: LABELS.purchaseDate,
      className: 'whitespace-nowrap tabular-nums',
      render: (b) => formatDate(b.purchaseDate),
    },
    {
      key: 'buyer',
      label: LABELS.buyer,
      className: '[overflow-wrap:anywhere]',
      render: (b) => b.payerName || 'Nhóm',
    },
    {
      key: 'unitPrice',
      label: LABELS.unitPrice,
      align: 'end',
      className: 'tabular-nums',
      render: (b) => <UnitPrice batch={b} />,
    },
    ...(isAdmin
      ? [{
          key: 'actions',
          label: '',
          align: 'end' as const,
          render: (b: ShuttlecockBatch) => (
            <div className="flex justify-end">
              <BatchActions batch={b} onAdjust={onAdjust} />
            </div>
          ),
        }]
      : []),
  ];

  return (
    <DataTable label="Lô cầu tồn kho" columns={columns} rows={batches} rowKey={(b) => b.id}>
      {(visible) => (
        <Panel flush>
          <div className="divide-y divide-line">
            {visible.map((b) => (
              <div key={b.id} className="min-w-0 space-y-1.5 px-3.5 py-2.5">
                <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(5rem,auto)] items-start gap-3">
                  <BatchName batch={b} />
                  <div className="min-w-0 text-right">
                    <StockLevel batch={b} showLabel />
                  </div>
                </div>
                <div className="text-xs leading-snug text-muted tabular-nums [overflow-wrap:anywhere]">
                  Ngày mua: {b.purchaseDate} • Người mua:{' '}
                  <strong className="font-semibold text-ink">{b.payerName || 'Nhóm'}</strong>
                  {b.notes && ` • Ghi chú: ${b.notes}`}
                </div>
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <div className="min-w-0 text-xs">
                    <span className="text-muted">Đơn giá</span>{' '}
                    <UnitPrice batch={b} />
                  </div>
                  {isAdmin && <BatchActions batch={b} onAdjust={onAdjust} />}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </DataTable>
  );
}
