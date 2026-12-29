'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@heroui/react';
import { CalendarPlus, Plus } from 'lucide-react';
import type { Confirm } from '@/components/confirm';
import { LinkButton } from '@/components/LinkButton';
import { DataRow, Panel, StatusBadge } from '@/components/ui';
import { formatMoney } from '@/lib/calculations';
import { LABELS } from '@/lib/labels';
import type { SchedulePlan } from '@/lib/types';
import { requestJson, useSubmit } from './api';
import { RowActions } from './fields';
import { flatButtonClass, iconSize, primaryButtonClass } from '@/components/styles';
import { scheduleCourtNames, scheduleTitle, sortSchedules } from './quarter-format';

export function SchedulePanel({ quarterId, schedules, canEdit, confirm, reload }: {
  quarterId: string;
  schedules: SchedulePlan[];
  canEdit: boolean;
  confirm: Confirm;
  reload: () => Promise<void>;
}) {
  const router = useRouter();
  const { saving, submit } = useSubmit(reload);

  const remove = async (schedule: SchedulePlan) => {
    const { confirmed } = await confirm({
      message: LABELS.confirmDeleteSchedule(scheduleTitle(schedule)),
      tone: 'danger',
    });
    if (!confirmed) return;
    await submit(async () => {
      await requestJson(`/api/quarters/${quarterId}/schedules/${schedule.id}`, 'DELETE');
      await reload();
    }, true);
  };

  return (
    <Panel
      flush
      title={LABELS.courtSchedule}
      actions={canEdit ? (
        <>
          <LinkButton href={`/quarters/${quarterId}/schedules/new`} className={flatButtonClass}>
            <Plus size={iconSize} />
            {LABELS.addSchedule}
          </LinkButton>
          <Button
            startContent={<CalendarPlus size={iconSize} />}
            isDisabled={!schedules.some((schedule) => schedule.isActive)}
            onPress={() => router.push(`/quarters/${quarterId}/generate`)}
            className={primaryButtonClass}
          >
            {LABELS.generateSessions}
          </Button>
        </>
      ) : undefined}
    >
      {schedules.length === 0 ? (
        <p className="px-3.5 py-3 text-sm text-muted">{LABELS.noSchedules}</p>
      ) : (
        <div className="divide-y divide-line">
          {sortSchedules(schedules).map((schedule) => (
            <DataRow
              key={schedule.id}
              title={(
                <span className="flex flex-wrap items-center gap-1.5 tabular-nums">
                  {scheduleTitle(schedule)}
                  {!schedule.isActive && <StatusBadge tone="neutral">{LABELS.paused}</StatusBadge>}
                </span>
              )}
              subtitle={(
                <span className="block break-words [overflow-wrap:anywhere]">
                  {schedule.venueName} • {scheduleCourtNames(schedule).join(', ')} • {formatMoney(schedule.estimatedHourlyPrice)}{LABELS.perHour}
                </span>
              )}
              trailing={canEdit ? (
                <div className="flex items-center gap-1">
                  <RowActions onEdit={() => router.push(`/quarters/${quarterId}/schedules/${schedule.id}`)} onDelete={() => remove(schedule)} isDisabled={saving} />
                </div>
              ) : undefined}
            />
          ))}
        </div>
      )}
    </Panel>
  );
}
