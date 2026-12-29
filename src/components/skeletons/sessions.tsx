'use client';

import React from 'react';
import {
  advanceFieldsClass, attendanceGridClass, createLayoutClass, createPricingClass, createScheduleClass, expensesGridClass, itemFieldsClass,
  qrLayoutClass, sessionSearchActionsClass, sessionSearchWidthClass, sessionTabClass, sessionTabListClass,
  shuttleFieldsClass, summaryOverviewClass,
} from '@/components/sessions/layout';
import { controlSizeClass, sessionRowClass } from '@/components/styles';
import { Panel } from '@/components/ui';
import { Bone, FilterTabsSkeleton, LIST_ROWS, MetricStripSkeleton, PageHeaderSkeleton, RowBones, RowsPanelSkeleton, TableOrRows } from './base';

export function SessionRowsSkeleton() {
  return (
    <div className="divide-y divide-line">
      {LIST_ROWS.map((row) => (
        <div key={row} className={sessionRowClass}>
          <div className="min-w-0 space-y-1 sm:flex-1">
            <Bone className="h-4 w-44 max-w-full rounded-lg" />
            <Bone className="h-3.5 w-36 max-w-full rounded-lg" />
          </div>
          <Bone className="h-5 w-20 rounded-lg sm:order-3" />
          <div className="col-span-2 flex justify-between gap-2 sm:order-2 sm:flex-col sm:items-end sm:gap-0.5">
            <Bone className="order-2 h-4 w-20 rounded-lg sm:order-none" />
            <Bone className="h-3.5 w-16 rounded-lg" />
          </div>
          <Bone className="hidden h-4 w-4 shrink-0 rounded-lg sm:order-4 sm:block" />
        </div>
      ))}
    </div>
  );
}

export function SessionsSkeleton({ withAction = true }: { withAction?: boolean }) {
  return (
    <div className="space-y-4" aria-hidden="true">
      <PageHeaderSkeleton
        withBadge
        toolbar={
          <>
            <div className={sessionSearchActionsClass}>
              <Bone className={`${controlSizeClass} ${sessionSearchWidthClass} min-w-0 flex-1 rounded-lg`} />
              {withAction && <Bone className={`${controlSizeClass} w-32 shrink-0 rounded-lg`} />}
            </div>
            <div className="sm:order-first"><FilterTabsSkeleton count={3} /></div>
          </>
        }
      />
      <SessionsTableSkeleton />
    </div>
  );
}

export function SessionsTableSkeleton() {
  return (
    <TableOrRows columns={7}>
      <Panel flush><SessionRowsSkeleton /></Panel>
    </TableOrRows>
  );
}

function FieldBone({ className = '' }: { className?: string }) {
  return (
    <div className={`min-w-0 space-y-1.5 ${className}`}>
      <Bone className="h-3.5 w-28 max-w-full rounded-lg" />
      <Bone className={`${controlSizeClass} w-full rounded-lg`} />
    </div>
  );
}

export function CreateSessionSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <Bone className={`${controlSizeClass} w-32 rounded-lg`} />
      <PageHeaderSkeleton />
      <div className={createLayoutClass}>
        <Panel>
          <div className={createScheduleClass}>
            <FieldBone className="col-span-2" />
            <FieldBone />
            <FieldBone />
            <FieldBone className="col-span-2" />
            <FieldBone className="col-span-2 sm:col-span-1" />
            <FieldBone className="col-span-2 sm:col-span-1" />
          </div>
        </Panel>
        <Panel>
          <div className={createPricingClass}>
            <FieldBone className="col-span-full" />
            <FieldBone />
            <FieldBone />
          </div>
        </Panel>
      </div>
      <Bone className={`${controlSizeClass} w-full rounded-lg sm:ml-auto sm:w-36`} />
    </div>
  );
}

function AttendanceSkeleton() {
  return (
    <>
      <Panel flush>
        <div className="flex items-start gap-2.5 px-3.5 py-2.5">
          <Bone className="h-4 w-4 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-1">
            <Bone className="h-4 w-52 max-w-full rounded-lg" />
            <Bone className="h-3.5 w-64 max-w-full rounded-lg" />
          </div>
        </div>
      </Panel>
      <div className={attendanceGridClass}>
        <Panel flush title={<Bone className="h-4 w-40 rounded-lg" />} actions={<Bone className="h-3.5 w-36 rounded-lg" />}>
          <div className="divide-y divide-line">
            {LIST_ROWS.map((row) => (
              <div key={row} className="flex items-center justify-between gap-3 px-3.5 py-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <Bone className="h-4 w-36 max-w-full rounded-lg" />
                  <Bone className="h-4 w-24 max-w-full rounded-lg" />
                </div>
                <Bone className={`${controlSizeClass} w-20 rounded-lg`} />
              </div>
            ))}
          </div>
        </Panel>
        <Panel flush title={<Bone className="h-4 w-36 rounded-lg" />}>
          <div className="space-y-2.5 px-3.5 py-3">
            <Bone className="h-3.5 w-60 max-w-full rounded-lg" />
            <div className="grid min-w-0 gap-2.5 min-[520px]:grid-cols-2">
              <Bone className={`${controlSizeClass} w-full rounded-lg`} />
              <Bone className={`${controlSizeClass} hidden w-full rounded-lg sm:block`} />
              <FieldBone />
              <Bone className={`${controlSizeClass} w-full self-end rounded-lg`} />
              <Bone className={`${controlSizeClass} w-full rounded-lg min-[520px]:col-span-2 min-[520px]:w-28 min-[520px]:justify-self-end`} />
            </div>
          </div>
          <div className="border-t border-line"><RowBones rows={1} /></div>
        </Panel>
      </div>
    </>
  );
}

export function SessionDetailSkeleton({ tab = 'attendance' }: { tab?: string }) {
  return (
    <div className="space-y-4" aria-hidden="true">
      <Bone className={`${controlSizeClass} w-28 rounded-lg`} />
      <PageHeaderSkeleton
        withBadge
        toolbar={
          <>
            <Bone className={`${controlSizeClass} w-32 rounded-lg`} />
            <Bone className={`${controlSizeClass} w-36 rounded-lg`} />
          </>
        }
      />
      <div className="py-1">
        <div className={`${sessionTabListClass} sm:w-112`}>
          {[0, 1, 2].map((tab) => <Bone key={tab} className={sessionTabClass} />)}
        </div>
      </div>
      {tab === 'expenses' ? (
        <div className={expensesGridClass}>
          {LIST_ROWS.map((panel) => <RowsPanelSkeleton key={panel} rows={1} />)}
        </div>
      ) : tab === 'settlement' ? (
        <Panel flush title={<Bone className="h-4 w-52 max-w-full rounded-lg" />}>
          <div className="border-b border-line px-3.5 py-2.5">
            <Bone className="h-3.5 w-96 max-w-full rounded-lg" />
          </div>
          <RowBones rows={5} />
        </Panel>
      ) : <AttendanceSkeleton />}
      <MetricStripSkeleton withHints />
    </div>
  );
}

export function SummaryQrBone() {
  return <Bone className="mx-auto aspect-square w-full max-w-44 rounded-lg" />;
}

export function SessionSummarySkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <PageHeaderSkeleton withAction />
      <Panel>
        <div className={summaryOverviewClass}>
          <div className="min-w-0 space-y-3">
            <Bone className="h-5 w-40 max-w-full rounded-lg" />
            <Bone className="h-5 w-36 max-w-full rounded-lg" />
            <Bone className="h-1.5 w-full rounded-lg" />
            <Bone className="h-4 w-48 max-w-full rounded-lg" />
          </div>
          <div className="min-w-0 space-y-1">
            <SummaryQrBone />
            <Bone className="mx-auto h-3.5 w-36 max-w-full rounded-lg" />
          </div>
        </div>
      </Panel>
      <Panel flush title={<Bone className="h-4 w-24 rounded-lg" />}>
        <RowBones rows={5} />
      </Panel>
    </div>
  );
}

export function SessionQrSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <Bone className={`${controlSizeClass} w-28 rounded-lg`} />
      <PageHeaderSkeleton />
      <Panel>
        <div className={qrLayoutClass}>
          <div className="grid min-w-0 grid-cols-2 gap-3 md:col-start-1 md:row-start-1">
            <div className="space-y-1">
              <Bone className="h-3.5 w-28 max-w-full rounded-lg" />
              <Bone className="h-4 w-36 max-w-full rounded-lg" />
            </div>
            <div className="space-y-1">
              <Bone className="ml-auto h-3.5 w-28 max-w-full rounded-lg md:ml-0" />
              <Bone className="ml-auto h-6 w-28 max-w-full rounded-lg md:ml-0" />
            </div>
          </div>
          <div className="min-w-0 md:col-start-2 md:row-span-2 md:row-start-1">
            <SessionQrBone />
          </div>
          <div className="min-w-0 divide-y divide-line border-t border-line md:col-start-1 md:row-start-2">
            {[0, 1].map((row) => (
              <div key={row} className="flex min-w-0 items-center justify-between gap-2.5 py-2.5">
                <div className="min-w-0 flex-1 space-y-1">
                  <Bone className="h-3.5 w-28 max-w-full rounded-lg" />
                  <Bone className="h-4 w-44 max-w-full rounded-lg" />
                </div>
                <Bone className={`${controlSizeClass} w-24 rounded-lg`} />
              </div>
            ))}
          </div>
        </div>
      </Panel>
    </div>
  );
}

export function SessionQrBone() {
  return <Bone className="mx-auto aspect-square w-full max-w-60 rounded-lg" />;
}

function SessionFormBones({ description = false, children }: { description?: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-4" aria-hidden="true">
      <Bone className={`${controlSizeClass} w-36 rounded-lg`} />
      <PageHeaderSkeleton withDescription={description} />
      <Panel>
        {children}
        <div className="mt-3.5 flex justify-end gap-2 border-t border-line pt-3">
          <Bone className={`${controlSizeClass} flex-1 rounded-lg sm:w-20 sm:flex-none`} />
          <Bone className={`${controlSizeClass} flex-1 rounded-lg sm:w-20 sm:flex-none`} />
        </div>
      </Panel>
    </div>
  );
}

export function SessionCollectSkeleton() {
  return <SessionFormBones description><FieldBone /></SessionFormBones>;
}

export function SessionCostSkeleton({ kind }: { kind?: string }) {
  return (
    <SessionFormBones>
      {kind === 'advance' ? (
        <div className={advanceFieldsClass}><FieldBone /><FieldBone /><FieldBone /></div>
      ) : kind === 'shuttle' ? (
        <div className={shuttleFieldsClass}><FieldBone /><FieldBone /></div>
      ) : (
        <div className={itemFieldsClass}>
          <div className="grid min-w-0 gap-x-3 gap-y-4 self-start sm:grid-cols-2">
            <FieldBone className="sm:col-span-2" />
            <FieldBone className={kind === 'expense' ? 'sm:col-span-2' : undefined} />
            {kind !== 'expense' && <FieldBone />}
            <FieldBone className="sm:col-span-2" />
          </div>
          <div className="min-w-0 space-y-2 border-t border-line pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
            <Bone className="h-3.5 w-24 rounded-lg" />
            {LIST_ROWS.slice(0, 3).map((row) => <Bone key={row} className={`${controlSizeClass} w-32 max-w-full rounded-lg`} />)}
          </div>
        </div>
      )}
    </SessionFormBones>
  );
}
