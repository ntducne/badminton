'use client';

import React from 'react';
import { Panel } from '@/components/ui';
import { controlSizeClass, iconButtonClass } from '@/components/styles';
import { balanceMetricsClass } from '@/components/treasury/BalanceSummary';
import { LIST_ROWS, Bone, PageHeaderSkeleton, FilterTabsSkeleton, TableOrRows } from './base';

function MoneyRowsSkeleton({ ledger, withActions }: { ledger: boolean; withActions: boolean }) {
  return (
    <TableOrRows columns={withActions ? 7 : 6}>
      <Panel flush>
        <div className="divide-y divide-line">
          {LIST_ROWS.map((row) => (
            <div key={row} className="min-w-0 space-y-1.5 px-3.5 py-2.5">
              <div className="flex items-start justify-between gap-3">
                <Bone className="h-4 w-40 max-w-full rounded-lg" />
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Bone className="h-4 w-20 rounded-lg" />
                  {!ledger && <Bone className="h-3.5 w-24 rounded-lg" />}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  {!ledger && <Bone className="h-5 w-20 rounded-lg" />}
                  <Bone className="h-3.5 w-40 max-w-full rounded-lg" />
                </div>
                {withActions && <Bone className={ledger ? iconButtonClass : `${controlSizeClass} w-24 shrink-0 rounded-lg`} />}
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </TableOrRows>
  );
}

export function TreasuryBodySkeleton({ tab = 'DEBTS', withActions = true }: {
  tab?: 'DEBTS' | 'EXPENSES' | 'LEDGER';
  withActions?: boolean;
}) {
  return (
    <div className="space-y-4" aria-hidden="true">
      <Panel>
        <div className={balanceMetricsClass}>
          {LIST_ROWS.slice(0, 4).map((row) => (
            <div key={row} className="min-w-0 space-y-1">
              <Bone className="h-3.5 w-24 max-w-full rounded-lg" />
              <Bone className="h-6 w-24 max-w-full rounded-lg" />
              {row === 0 && <Bone className="h-3.5 w-28 max-w-full rounded-lg" />}
            </div>
          ))}
        </div>
      </Panel>
      <FilterTabsSkeleton count={withActions ? 3 : 2} />
      <div className="space-y-2.5">
        <Bone className="h-5 w-48 max-w-full rounded-lg" />
        {tab === 'EXPENSES' ? (
          <SpendRowsSkeleton withActions={withActions} columns={withActions ? 6 : 5} />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <FilterTabsSkeleton />
              <FilterTabsSkeleton />
            </div>
            <MoneyRowsSkeleton ledger={tab === 'LEDGER'} withActions={withActions} />
          </>
        )}
      </div>
      {tab === 'LEDGER' && (
        <Panel flush>
          <div className="grid divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            {[0, 1].map((group) => (
              <div key={group} className="space-y-2 p-3.5 sm:p-4">
                <div className="flex items-center justify-between gap-2">
                  <Bone className="h-5 w-20 rounded-lg" />
                  <Bone className="h-4 w-24 rounded-lg" />
                </div>
                <Bone className="h-4 w-full rounded-lg" />
                <Bone className="h-4 w-full rounded-lg" />
              </div>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}

export function TreasurySkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <PageHeaderSkeleton withBadge toolbar={<Bone className={`${controlSizeClass} w-full rounded-lg sm:w-44`} />} />
      <TreasuryBodySkeleton />
    </div>
  );
}

export function SpendRowsSkeleton({ withActions = true, columns = withActions ? 7 : 6 }: { withActions?: boolean; columns?: number }) {
  return (
    <div aria-hidden="true">
      <TableOrRows columns={columns}>
        <Panel flush>
          <div className="divide-y divide-line">
            {LIST_ROWS.map((row) => (
              <div key={row} className="min-w-0 space-y-1.5 px-3.5 py-2.5">
                <div className="flex items-start justify-between gap-3">
                  <Bone className="h-4 w-40 max-w-full rounded-lg" />
                  <Bone className="h-4 w-20 shrink-0 rounded-lg" />
                </div>
                <div className="flex flex-wrap items-end justify-between gap-1.5">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Bone className="h-3.5 w-32 rounded-lg" />
                      <Bone className="h-5 w-16 rounded-lg" />
                    </div>
                    <Bone className="h-3.5 w-40 max-w-full rounded-lg" />
                  </div>
                  {withActions && (
                    <div className="flex shrink-0 gap-1">
                      <Bone className={iconButtonClass} />
                      <Bone className={iconButtonClass} />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </TableOrRows>
    </div>
  );
}
