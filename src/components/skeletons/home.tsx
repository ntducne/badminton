'use client';

import React from 'react';
import { Panel } from '@/components/ui';
import { controlSizeClass, homeFeatureClass, mainClass } from '@/components/styles';
import { Bone, LIST_ROWS, MetricStripSkeleton, PageHeaderSkeleton, TableOrRows } from './base';
import { SessionRowsSkeleton } from './sessions';

export function OverviewSkeleton() {
  return (
    <div className={mainClass} aria-hidden="true">
      <PageHeaderSkeleton withBadge withAction />
      <Panel flush>
        <div className={homeFeatureClass}>
          <div className="flex min-w-0 flex-col items-start gap-2.5 p-3.5 sm:p-4">
            <Bone className="h-6 w-60 max-w-full rounded-lg" />
            <Bone className="h-4 w-72 max-w-full rounded-lg" />
            <Bone className={`${controlSizeClass} w-36 rounded-lg`} />
          </div>
          <div className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-2.5 p-3.5 sm:p-4 lg:border-l lg:border-line">
            <div className="col-span-2 space-y-1">
              <Bone className="h-3.5 w-28 rounded-lg" />
              <Bone className="h-4 w-36 rounded-lg" />
            </div>
            <div className="min-w-0 space-y-1">
              <Bone className="h-3.5 w-24 max-w-full rounded-lg" />
              <Bone className="h-4 w-40 max-w-full rounded-lg" />
            </div>
            <div className="min-w-0 space-y-1">
              <Bone className="h-3.5 w-24 max-w-full rounded-lg" />
              <Bone className="h-4 w-12 rounded-lg" />
            </div>
          </div>
        </div>
        <div className="space-y-2 border-t border-line p-3.5 sm:p-4">
          <div className="flex flex-wrap justify-between gap-1">
            <Bone className="h-4 w-36 rounded-lg" />
            <Bone className="h-3.5 w-28 rounded-lg" />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {LIST_ROWS.map((row) => <Bone key={row} className="h-5 w-20 rounded-lg" />)}
          </div>
        </div>
      </Panel>
      <MetricStripSkeleton withHints />
      <Panel
        flush
        title={<Bone className="h-5 w-44 rounded-lg" />}
        actions={<Bone className={`${controlSizeClass} w-20 rounded-lg`} />}
      >
        <TableOrRows columns={7} embedded>
          <SessionRowsSkeleton />
        </TableOrRows>
      </Panel>
    </div>
  );
}
