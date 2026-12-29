'use client';

import React from 'react';
import { Button, Chip } from '@heroui/react';
import { Plus } from 'lucide-react';
import { LinkButton } from '@/components/LinkButton';
import { Panel } from '@/components/ui';
import { LABELS } from '@/lib/labels';
import type { Quarter } from '@/lib/types';
import { requestJson, useSubmit } from './api';
import { flatButtonClass, iconSize, quietIconButtonClass } from '@/components/styles';
import { configBody, formatDate, type QuarterConfig } from './quarter-format';

export function DaysOffPanel({ quarter, config, daysOff, canEdit, reload }: {
  quarter: Quarter;
  config: QuarterConfig;
  daysOff: string[];
  canEdit: boolean;
  reload: () => Promise<void>;
}) {
  const removal = useSubmit(reload);

  const put = async (next: string[]) => {
    await requestJson(`/api/quarters/${quarter.id}`, 'PUT', { ...configBody(quarter, config), daysOff: next });
    await reload();
  };

  return (
    <Panel
      title={LABELS.daysOff}
      actions={canEdit ? (
        removal.saving ? (
          <Button startContent={<Plus size={iconSize} />} isDisabled className={flatButtonClass}>
            {LABELS.addDayOff}
          </Button>
        ) : (
          <LinkButton href={`/quarters/${quarter.id}/days-off`} className={flatButtonClass}>
            <Plus size={iconSize} />
            {LABELS.addDayOff}
          </LinkButton>
        )
      ) : undefined}
    >
      {daysOff.length === 0 ? (
        <p className="text-sm text-muted">{LABELS.noDaysOff}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {daysOff.map((day) => (
            <Chip
              key={day}
              variant="flat"
              isDisabled={removal.saving}
              onClose={canEdit ? () => removal.submit(() => put(daysOff.filter((item) => item !== day)), true) : undefined}
              classNames={{
                base: 'h-auto min-h-11 max-w-full rounded-lg bg-subtle ps-2 pe-0 md:min-h-9',
                content: 'text-sm text-ink tabular-nums',
                closeButton: `${quietIconButtonClass} flex shrink-0 items-center justify-center opacity-100`,
              }}
            >
              {formatDate(day)}
            </Chip>
          ))}
        </div>
      )}
    </Panel>
  );
}
