'use client';

import React from 'react';
import { Pencil } from 'lucide-react';
import { LinkButton } from '@/components/LinkButton';
import { Panel } from '@/components/ui';
import { formatMoney } from '@/lib/calculations';
import { LABELS } from '@/lib/labels';
import type { Quarter } from '@/lib/types';
import { CANCELLATION_LABELS, CARRY_LABELS } from './ConfigForm';
import { flatButtonClass, iconSize, quarterConfigGridClass } from '@/components/styles';
import { configBody, formatDate, type QuarterConfig } from './quarter-format';

export function ConfigPanel({ quarter, config, canEdit }: {
  quarter: Quarter;
  config: QuarterConfig;
  canEdit: boolean;
}) {
  const values = configBody(quarter, config);
  const rows: Array<[string, string]> = [
    [LABELS.startDate, formatDate(quarter.startDate)],
    [LABELS.endDate, formatDate(quarter.endDate)],
    [LABELS.startingBalance, formatMoney(quarter.startingBalance)],
    [LABELS.absenceDeadline, String(values.absenceDeadlineHours)],
    [LABELS.targetPlayers, String(values.defaultTargetPlayers)],
    [LABELS.maleSurcharge, formatMoney(values.maleSurcharge)],
    [LABELS.guestMaleSurcharge, formatMoney(values.defaultGuestSurcharge)],
    [LABELS.guestFemaleSurcharge, formatMoney(values.defaultGuestFemaleSurcharge)],
    [LABELS.roundingUnit, formatMoney(values.roundingUnit)],
    [LABELS.cancellationFee, CANCELLATION_LABELS[values.cancellationFeePolicy]],
    [LABELS.balanceCarry, CARRY_LABELS[values.balanceCarryPolicy]],
  ];

  return (
    <Panel
      title={LABELS.config}
      actions={canEdit ? (
        <LinkButton href={`/quarters/${quarter.id}/config`} className={flatButtonClass}>
          <Pencil size={iconSize} />
          {LABELS.edit}
        </LinkButton>
      ) : undefined}
    >
      <dl className={quarterConfigGridClass}>
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0 space-y-0.5 [overflow-wrap:anywhere]">
            <dt className="text-xs leading-snug text-muted">{label}</dt>
            <dd className="text-sm font-semibold leading-snug text-ink tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
