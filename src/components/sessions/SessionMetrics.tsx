import React from 'react';
import { Metric, MetricStrip } from '@/components/ui';
import { formatMoneyShort } from '@/lib/calculations';
import type { Session, SessionCalculation } from '@/lib/types';

export function SessionMetrics({ session, calculation }: { session: Session; calculation: SessionCalculation | null }) {
  return (
    <MetricStrip>
      <Metric
        label="Người tham gia"
        value={`${calculation?.activeCount || 0} / ${session.targetPlayers}`}
        hint={(
          <span className={(calculation?.neededGuests || 0) > 0 ? 'text-warning' : 'text-success'}>
            {calculation?.playerStatusText}
          </span>
        )}
      />
      <Metric
        label="Tiền sân"
        value={formatMoneyShort(session.totalCourtFee)}
        hint={!calculation?.pricingInUse && <>~{formatMoneyShort(calculation?.courtFeePerPerson)} / người</>}
      />
      <Metric
        label="Cầu đã dùng"
        value={formatMoneyShort(session.totalShuttleFee)}
        hint={<>{session.shuttleUsages?.reduce((sum, usage) => sum + usage.ballsUsed, 0) || 0} quả</>}
      />
      <Metric
        label="Tổng chi buổi"
        value={formatMoneyShort(session.totalExpense)}
        hint={<>Thu guest: {formatMoneyShort(session.totalGuestRevenue)}</>}
      />
    </MetricStrip>
  );
}
