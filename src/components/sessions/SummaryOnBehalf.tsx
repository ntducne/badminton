import React from 'react';
import { DataRow, Panel, StatusBadge } from '@/components/ui';
import { LABELS } from '@/lib/labels';
import { thousands, type Summary } from './summary-format';

type CostCategory = NonNullable<Summary['onBehalf']['costs'][number]['category']>;

const categoryNames: Record<CostCategory, string> = {
  COURT: LABELS.court,
  SHUTTLE: LABELS.shuttle,
  DRINK: LABELS.drink,
  OTHER: LABELS.other,
};

const paidForStatus = {
  PAID: { tone: 'success', label: LABELS.paid },
  PARTIAL: { tone: 'warning', label: LABELS.outstanding },
  UNPAID: { tone: 'danger', label: LABELS.unpaid },
} as const;

export function SummaryOnBehalf({ onBehalf }: Pick<Summary, 'onBehalf'>) {
  if (onBehalf.collected.length + onBehalf.costs.length + onBehalf.paidFor.length === 0) return null;

  return (
    <Panel flush title={LABELS.onBehalf}>
      <div className="divide-y divide-line">
        {onBehalf.collected.length > 0 && (
          <section>
            <h3 className="px-3.5 pt-2.5 text-xs font-semibold text-muted">{LABELS.collectedForFund}</h3>
            {onBehalf.collected.map((row) => (
              <DataRow
                key={row.collectionId ?? row.collectionPaymentId}
                title={`${row.collectorName} ← ${row.fromName}`}
                subtitle={<span className="tabular-nums [overflow-wrap:anywhere]">{thousands(row.amount)}</span>}
                trailing={
                  <StatusBadge tone={row.handedOver ? 'success' : 'warning'}>
                    {row.handedOver ? LABELS.handedOver : LABELS.notHandedOver}
                  </StatusBadge>
                }
              />
            ))}
          </section>
        )}
        {onBehalf.costs.length > 0 && (
          <section>
            <h3 className="px-3.5 pt-2.5 text-xs font-semibold text-muted">{LABELS.advancedCost}</h3>
            {onBehalf.costs.map((row) => (
              <DataRow
                key={row.advanceId}
                title={row.userName}
                subtitle={
                  <span className="tabular-nums [overflow-wrap:anywhere]">
                    {[row.category ? categoryNames[row.category] : '', row.notes, thousands(row.amount)].filter(Boolean).join(' · ')}
                  </span>
                }
                trailing={
                  <StatusBadge tone={row.refunded ? 'success' : 'warning'}>
                    {row.refunded ? LABELS.refunded : LABELS.notRefunded}
                  </StatusBadge>
                }
              />
            ))}
          </section>
        )}
        {onBehalf.paidFor.length > 0 && (
          <section>
            <h3 className="px-3.5 pt-2.5 text-xs font-semibold text-muted">{LABELS.paidForOthers}</h3>
            {onBehalf.paidFor.map((row) => (
              <DataRow
                key={row.participantId}
                title={`${row.payerName} → ${row.userName}`}
                subtitle={<span className="tabular-nums [overflow-wrap:anywhere]">{thousands(row.amount)}</span>}
                trailing={
                  <StatusBadge tone={paidForStatus[row.status as keyof typeof paidForStatus].tone}>
                    {paidForStatus[row.status as keyof typeof paidForStatus].label}
                  </StatusBadge>
                }
              />
            ))}
          </section>
        )}
        <div className="divide-y divide-line">
          {onBehalf.totals.map((person) => (
            <div key={person.personId} className="px-3.5 py-2.5 min-w-0">
              <p className="text-sm font-semibold text-ink [overflow-wrap:anywhere]">{person.name}</p>
              <p className="text-xs text-muted tabular-nums [overflow-wrap:anywhere]">
                {([
                  [LABELS.collectedForFund, person.collected],
                  [LABELS.notHandedOver, person.notHandedOver],
                  [LABELS.advancedCost, person.advanced],
                  [LABELS.notRefunded, person.advancedNotRefunded],
                  [LABELS.paidForOthers, person.paidForOthers],
                ] as const)
                  .filter(([, amount]) => amount > 0)
                  .map(([label, amount]) => `${label} ${thousands(amount)}`)
                  .join(' · ')}
              </p>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}
