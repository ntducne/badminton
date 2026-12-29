'use client';

import React from 'react';
import { iconButtonClass } from '@/components/styles';
import { Panel } from '@/components/ui';
import { LIST_ROWS, Bone, PageHeaderSkeleton, FilterTabsSkeleton, TableOrRows } from './base';

export function ShuttlecockStockSkeleton() {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2" aria-hidden="true">
      <div className="min-w-0 space-y-1">
        <Bone className="h-3.5 w-36 max-w-full rounded-lg" />
        <Bone className="h-6 w-28 max-w-full rounded-lg" />
      </div>
      <Bone className="h-5 w-28 rounded-lg" />
    </div>
  );
}

export function ShuttlecockRowsSkeleton({ movements = false }: { movements?: boolean }) {
  return (
    <TableOrRows columns={6}>
      <Panel flush>
        <div className="divide-y divide-line" aria-hidden="true">
          {LIST_ROWS.map((row) => (
            <div key={row} className="min-w-0 space-y-1.5 px-3.5 py-2.5">
              <div className="flex min-w-0 items-start justify-between gap-3">
                <Bone className="h-4 w-36 max-w-full rounded-lg" />
                <div className="shrink-0 space-y-1">
                  <Bone className="h-5 w-20 rounded-lg" />
                  {!movements && <Bone className="h-1.5 w-full rounded-lg" />}
                </div>
              </div>
              <Bone className="h-3.5 w-48 max-w-full rounded-lg" />
              {movements ? (
                <Bone className="h-3.5 w-36 max-w-full rounded-lg" />
              ) : (
                <div className="flex min-w-0 flex-wrap items-end justify-between gap-2">
                  <Bone className="h-3.5 w-40 max-w-full rounded-lg" />
                  <div className="flex shrink-0 gap-1.5">
                    <Bone className={iconButtonClass} />
                    <Bone className={iconButtonClass} />
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </Panel>
    </TableOrRows>
  );
}

export function ShuttlecockSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <PageHeaderSkeleton withAction />
      <Panel>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <ShuttlecockStockSkeleton />
          <FilterTabsSkeleton count={2} />
        </div>
      </Panel>
      <ShuttlecockRowsSkeleton />
    </div>
  );
}
