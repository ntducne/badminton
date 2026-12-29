'use client';

import React from 'react';
import { Panel } from '@/components/ui';
import { controlSizeClass, mainClass, pageHeaderClass, quarterConfigGridClass, quarterScheduleClass, sectionHeaderClass } from '@/components/styles';
import { QuarterMembersSkeleton } from './members';
import { SpendRowsSkeleton } from './treasury';
import { LIST_ROWS, Bone, PageHeaderSkeleton, TableOrRows, MetricStripSkeleton, RowBones } from './base';

export function QuartersSkeleton() {
  return (
    <div className={mainClass} aria-hidden="true">
      <div className={`${pageHeaderClass} max-sm:flex-row max-sm:items-center max-sm:justify-between`}>
        <Bone className="h-7 w-32 max-w-full rounded-lg sm:h-8" />
        <Bone className={`${controlSizeClass} w-32 shrink-0 rounded-lg`} />
      </div>
      <TableOrRows columns={6} rows={3}>
        <Panel flush>
          <div className="divide-y divide-line">
            {LIST_ROWS.slice(0, 3).map((row) => (
              <div key={row} className="min-w-0 space-y-1.5 px-3.5 py-2.5">
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                  <Bone className="h-4 w-32 max-w-full rounded-lg" />
                  <Bone className="h-5 w-20 rounded-lg" />
                </div>
                <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                  <Bone className="h-3.5 w-36 max-w-full rounded-lg" />
                  <Bone className="h-3.5 w-40 max-w-full rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </TableOrRows>
    </div>
  );
}

export function QuarterDetailSkeleton() {
  return (
    <div className={mainClass} aria-hidden="true">
      <Bone className={`${controlSizeClass} w-36 rounded-lg`} />
      <PageHeaderSkeleton withBadge toolbar={
        <>
          {[0, 1, 2].map((action) => <Bone key={action} className={`${controlSizeClass} w-24 rounded-lg`} />)}
        </>
      } />
      <MetricStripSkeleton />
      <div className={quarterScheduleClass}>
        <Panel
          flush
          title={<Bone className="h-5 w-20 rounded-lg" />}
          actions={
            <>
              <Bone className={`${controlSizeClass} w-24 rounded-lg`} />
              <Bone className={`${controlSizeClass} w-28 rounded-lg`} />
            </>
          }
        >
          <RowBones rows={2} />
        </Panel>
        <Panel
          title={<Bone className="h-5 w-20 rounded-lg" />}
          actions={<Bone className={`${controlSizeClass} w-24 rounded-lg`} />}
        >
          <Bone className="h-4 w-32 rounded-lg" />
        </Panel>
      </div>
      <div className="space-y-2.5">
        <div className={sectionHeaderClass}>
          <Bone className="h-5 w-28 rounded-lg" />
          <Bone className={`${controlSizeClass} w-32 rounded-lg`} />
        </div>
        <SpendRowsSkeleton />
      </div>
      <QuarterMembersSkeleton />
      <Panel
        title={<Bone className="h-5 w-24 rounded-lg" />}
        actions={<Bone className={`${controlSizeClass} w-20 rounded-lg`} />}
      >
        <div className={quarterConfigGridClass}>
          {Array.from({ length: 11 }, (_, i) => (
            <div key={i} className="space-y-1">
              <Bone className="h-3.5 w-24 max-w-full rounded-lg" />
              <Bone className="h-4 w-16 rounded-lg" />
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

export function GeneratePreviewSkeleton() {
  return (
    <div className="min-w-0 space-y-4" aria-hidden="true">
      <div className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div key={item} className="min-w-0 space-y-1">
            <Bone className="h-3.5 w-24 max-w-full rounded-lg" />
            <Bone className="h-6 w-28 max-w-full rounded-lg" />
          </div>
        ))}
      </div>
      <div className="divide-y divide-line border-t border-line">
        {LIST_ROWS.map((row) => (
          <div key={row} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-2 sm:grid-cols-3">
            <Bone className="col-start-1 row-start-1 h-4 w-32 max-w-full rounded-lg" />
            <Bone className="col-start-1 row-start-2 h-3.5 w-24 max-w-full rounded-lg sm:col-start-2 sm:row-start-1" />
            <Bone className="col-start-2 row-span-2 row-start-1 h-4 w-20 rounded-lg sm:col-start-3 sm:row-span-1 sm:row-start-1 sm:justify-self-end" />
          </div>
        ))}
      </div>
    </div>
  );
}
