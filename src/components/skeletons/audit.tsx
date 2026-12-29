'use client';

import React from 'react';
import { controlSizeClass } from '@/components/styles';
import { Panel } from '@/components/ui';
import { LIST_ROWS, Bone, PageHeaderSkeleton, TableOrRows } from './base';

export function AuditSkeleton({ showHeader = true }: { showHeader?: boolean }) {
  return (
    <div className={showHeader ? 'space-y-4' : undefined} aria-hidden="true">
      {showHeader && <PageHeaderSkeleton />}

      <TableOrRows columns={6}>
        <Panel flush>
          <div className="divide-y divide-line">
            {LIST_ROWS.map((row) => (
              <div key={row} className="min-w-0 space-y-1.5 px-3.5 py-2.5">
                <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <Bone className="h-4 w-36 max-w-full rounded-lg" />
                  <Bone className="h-3.5 w-28 max-w-full rounded-lg" />
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                  <Bone className="h-5 w-20 shrink-0 rounded-lg" />
                  <Bone className="h-3.5 w-40 max-w-full rounded-lg" />
                </div>
                <Bone className="h-3.5 w-40 max-w-full rounded-lg" />
                <Bone className={`${controlSizeClass} w-44 max-w-full rounded-lg`} />
              </div>
            ))}
          </div>
        </Panel>
      </TableOrRows>
    </div>
  );
}

export function AuditDetailSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <Bone className={`${controlSizeClass} w-36 rounded-lg`} />
      <PageHeaderSkeleton withDescription={false} />
      <Panel flush>
        <div className="border-b border-line px-3.5 py-2.5">
          <Bone className="h-3.5 w-52 max-w-full rounded-lg" />
        </div>
        <div className="space-y-1.5 px-3.5 py-2.5">
          {['w-1/5', 'w-2/5', 'w-1/3', 'w-1/2', 'w-1/5'].map((width, row) => (
            <Bone key={row} className={`h-3.5 rounded-lg ${width}`} />
          ))}
        </div>
      </Panel>
    </div>
  );
}
