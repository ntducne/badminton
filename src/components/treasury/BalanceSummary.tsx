import React from 'react';
import { Wallet } from 'lucide-react';
import { iconSize } from '@/components/styles';
import { Metric, Panel } from '@/components/ui';
import { formatMoney } from '@/lib/calculations';
import type { TreasurySummary } from '@/lib/types';

export const balanceMetricsClass = 'grid min-w-0 grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4 lg:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))] sm:[&>div:first-child]:border-r sm:[&>div:first-child]:border-line sm:[&>div:first-child]:pr-3';

export function BalanceSummary({ summary }: { summary: TreasurySummary }) {
  return (
    <Panel>
      <dl className={balanceMetricsClass}>
        <Metric
          label="Số dư quỹ hiện tại"
          value={formatMoney(summary.currentFundBalance || 0)}
          icon={<Wallet size={iconSize} />}
          hint={<>Số dư đầu kỳ <span className="font-medium text-ink">{formatMoney(summary.startingBalance || 0)}</span></>}
        />
        <Metric label="Tổng thực thu" value={<>+{formatMoney(summary.totalIncome || 0)}</>} />
        <Metric label="Còn phải thu" value={formatMoney(summary.totalReceivable || 0)} />
        <Metric label="Còn phải trả" value={formatMoney(summary.totalPayable || 0)} />
      </dl>
    </Panel>
  );
}
