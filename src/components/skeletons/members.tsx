'use client';

import React from 'react';
import { Panel } from '@/components/ui';
import { controlSizeClass, iconButtonClass, memberRowClass, memberRowGridClass, sectionHeaderClass } from '@/components/styles';
import { LIST_ROWS, Bone, PageHeaderSkeleton, FilterTabsSkeleton, TableOrRows } from './base';

function MemberRowsSkeleton({ withActions = false }: { withActions?: boolean }) {
  return (
    <Panel flush>
      <div className="divide-y divide-line">
        {LIST_ROWS.map((row) => (
          <div key={row} className={memberRowClass}>
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
              <div className="flex min-w-0 flex-1 basis-40 items-start gap-2">
                <Bone className="h-8 w-8 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1 space-y-1">
                  <Bone className="h-4 w-36 max-w-full rounded-lg" />
                  <Bone className="h-3.5 w-56 max-w-full rounded-lg" />
                </div>
              </div>
              <Bone className="ml-auto h-5 w-24 rounded-lg" />
            </div>

            <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1.5 sm:pl-10">
              <div className="grid min-w-0 flex-1 basis-64 gap-y-2 lg:grid-cols-2 lg:gap-x-4">
                {[0, 1].map((group) => (
                  <div key={group} className={memberRowGridClass}>
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="min-w-0 space-y-0.5">
                        <Bone className="h-3 w-20 max-w-full rounded-lg" />
                        <Bone className="h-3.5 w-14 max-w-full rounded-lg" />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
              {withActions && (
                <div className="ml-auto flex shrink-0 gap-1">
                  <Bone className={iconButtonClass} />
                  <Bone className={iconButtonClass} />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

export function MembersSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <PageHeaderSkeleton withBadge toolbar={<Bone className={`${controlSizeClass} w-full rounded-lg sm:w-48`} />} />
      <TableOrRows columns={10} wide="xl">
        <MemberRowsSkeleton />
      </TableOrRows>
    </div>
  );
}

export function QuarterMembersSkeleton({ canEdit = true }: { canEdit?: boolean }) {
  return (
    <div className="space-y-2.5" aria-hidden="true">
      <div className={sectionHeaderClass}>
        <Bone className="h-5 w-44 max-w-full rounded-lg" />
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <FilterTabsSkeleton />
          <Bone className={`${controlSizeClass} w-full rounded-lg sm:w-48`} />
          {canEdit && <Bone className={`${controlSizeClass} w-32 rounded-lg`} />}
        </div>
      </div>
      <TableOrRows columns={canEdit ? 11 : 10} wide="xl">
        <MemberRowsSkeleton withActions={canEdit} />
      </TableOrRows>
    </div>
  );
}

export function UsersSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="xl:[&>div>div:last-child]:max-w-[85%]">
        <PageHeaderSkeleton withDescription={false} toolbar={
          <>
            <Bone className={`${controlSizeClass} min-w-0 flex-1 basis-40 rounded-lg sm:w-48 sm:flex-none sm:basis-auto min-[1400px]:w-56`} />
            <Bone className={`${controlSizeClass} w-36 shrink-0 rounded-lg`} />
            <div className="inline-flex max-w-full flex-wrap gap-0.5 rounded-lg bg-subtle p-0.5 sm:ml-auto">
              {['w-16', 'w-18', 'w-28', 'w-23', 'w-19'].map((width) => (
                <Bone key={width} className={`${controlSizeClass} ${width} rounded-lg`} />
              ))}
            </div>
          </>
        } />
      </div>
      <TableOrRows columns={7}>
        <Panel flush>
          <div className="divide-y divide-line">
            {LIST_ROWS.map((row) => (
              <div key={row} className="min-w-0 px-3.5 py-2.5">
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Bone className="h-4 w-36 max-w-full rounded-lg" />
                    <Bone className="h-5 w-20 rounded-lg" />
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Bone className={iconButtonClass} />
                    <Bone className={iconButtonClass} />
                  </div>
                </div>
                <Bone className="mt-1.5 h-3.5 w-48 max-w-full rounded-lg" />
              </div>
            ))}
          </div>
        </Panel>
      </TableOrRows>
    </div>
  );
}
