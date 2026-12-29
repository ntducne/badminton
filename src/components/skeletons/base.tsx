'use client';

import React from 'react';
import { Skeleton } from '@heroui/react';
import { Panel } from '@/components/ui';
import { controlSizeClass, metricsGridClass, pageHeaderClass } from '@/components/styles';

const cx = (...classes: Array<string | undefined | false>) => classes.filter(Boolean).join(' ');

export const LIST_ROWS = [0, 1, 2, 3, 4];

export function Bone({
  className = '',
  inverted = false,
}: {
  className?: string;
  inverted?: boolean;
}) {
  return (
    <Skeleton
      className={cx(
        'before:hidden after:bg-transparent!',
        inverted ? '!bg-on-strong/15' : '!bg-subtle',
        className
      )}
    />
  );
}

export function PageHeaderSkeleton({
  withBadge = false,
  withAction = false,
  withDescription = true,
  toolbar,
}: {
  withBadge?: boolean;
  withAction?: boolean;
  withDescription?: boolean;
  toolbar?: React.ReactNode;
}) {
  return (
    <div className={pageHeaderClass}>
      <div className="min-w-0 space-y-1.5 sm:grow">
        <div className="flex flex-wrap items-center gap-2">
          <Bone className="h-7 sm:h-8 w-52 max-w-full rounded-lg" />
          {withBadge && <Bone className="h-5 w-24 rounded-lg" />}
        </div>
        {withDescription && <Bone className="h-4 w-72 sm:w-96 max-w-full rounded-lg" />}
      </div>
      {toolbar ? (
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:max-w-[64%] sm:justify-end">
          {toolbar}
          {withAction && <Bone className={`${controlSizeClass} w-40 rounded-lg`} />}
        </div>
      ) : withAction && <Bone className={`${controlSizeClass} w-40 max-w-full shrink-0 rounded-lg`} />}
    </div>
  );
}

export function FilterToolbarSkeleton({ count }: { count: number }) {
  return (
    <>
      <FilterTabsSkeleton count={count} />
      <Bone className={`${controlSizeClass} w-full rounded-lg sm:w-48 min-[1400px]:w-56`} />
    </>
  );
}

export function FilterTabsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="inline-flex items-center gap-0.5 rounded-lg bg-subtle p-0.5 max-w-full">
      {Array.from({ length: count }).map((_, index) => (
        <Bone key={index} className={`${controlSizeClass} w-20 rounded-lg`} />
      ))}
    </div>
  );
}

export function TableBones({ columns, rows = LIST_ROWS.length }: { columns: number; rows?: number }) {
  const cells = Array.from({ length: columns }, (_, index) => index);
  const grid = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` };
  return (
    <div aria-hidden="true">
      <div className="grid h-9 items-center gap-2 rounded-t-lg bg-subtle px-3.5" style={grid}>
        {cells.map((cell) => (
          <span key={cell} className="h-3 w-16 max-w-full rounded-lg bg-line" />
        ))}
      </div>
      <div className="divide-y divide-line">
        {LIST_ROWS.slice(0, rows).map((row) => (
          <div key={row} className="grid h-10 items-center gap-2 px-3.5" style={grid}>
            {cells.map((cell) => (
              <Bone key={cell} className={cx('h-4 max-w-full rounded-lg', cell === 0 ? 'w-28' : 'w-20')} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function TableOrRows({ columns, wide = 'lg', rows, embedded, children }: {
  columns: number;
  wide?: 'lg' | 'xl';
  rows?: number;
  embedded?: boolean;
  children: React.ReactNode;
}) {
  const table = <TableBones columns={columns} rows={rows} />;
  return (
    <div className="min-w-0">
      <div className={wide === 'xl' ? 'hidden min-[1440px]:block' : 'hidden lg:block'}>
        {embedded ? table : <Panel flush>{table}</Panel>}
      </div>
      <div className={wide === 'xl' ? 'min-[1440px]:hidden' : 'lg:hidden'}>{children}</div>
    </div>
  );
}

export function StatCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cx(
        'bg-surface rounded-lg p-3.5 flex flex-col justify-between gap-2 min-w-0',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <Bone className="h-3.5 w-20 rounded-lg" />
        <Bone className="w-7 h-7 rounded-lg shrink-0" />
      </div>
      <div className="min-w-0 space-y-2">
        <Bone className="h-6 w-24 max-w-full rounded-lg" />
        <Bone className="h-3.5 w-28 max-w-full rounded-lg" />
      </div>
    </div>
  );
}

export function RowBones({ rows = 3 }: { rows?: number }) {
  return (
    <div className="divide-y divide-line" aria-hidden="true">
      {LIST_ROWS.slice(0, rows).map((row) => (
        <div key={row} className="flex items-center justify-between gap-3 px-3.5 py-2 min-h-11">
          <div className="min-w-0 flex-1 space-y-1.5">
            <Bone className="h-4 w-40 max-w-full rounded-lg" />
            <Bone className="h-3.5 w-56 max-w-full rounded-lg" />
          </div>
          <Bone className="h-5 w-24 rounded-lg shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function RowsPanelSkeleton({ rows }: { rows?: number }) {
  return (
    <Panel flush title={<Bone className="h-4 w-32 rounded-lg" />}>
      <RowBones rows={rows} />
    </Panel>
  );
}

export function FormSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <Bone className={`${controlSizeClass} w-36 rounded-lg`} />
      <PageHeaderSkeleton withDescription={false} />
      <Panel>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="space-y-1.5">
              <Bone className="h-3.5 w-28 rounded-lg" />
              <Bone className={`${controlSizeClass} w-full rounded-lg`} />
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2 border-t border-line mt-3.5 pt-3">
          <Bone className={`${controlSizeClass} flex-1 rounded-lg sm:w-20 sm:flex-none`} />
          <Bone className={`${controlSizeClass} flex-1 rounded-lg sm:w-20 sm:flex-none`} />
        </div>
      </Panel>
    </div>
  );
}

export function MetricStripSkeleton({ withHints }: { withHints?: boolean }) {
  return (
    <Panel>
      <div className={metricsGridClass} aria-hidden="true">
        {LIST_ROWS.slice(0, 4).map((row) => (
          <div key={row} className="min-w-0 space-y-1">
            <Bone className="h-3.5 w-24 max-w-full rounded-lg" />
            <Bone className="h-6 w-20 max-w-full rounded-lg" />
            {withHints && <Bone className="h-3.5 w-28 max-w-full rounded-lg" />}
          </div>
        ))}
      </div>
    </Panel>
  );
}
