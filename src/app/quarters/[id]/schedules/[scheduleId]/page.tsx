'use client';

import React, { use, useCallback } from 'react';
import { FormRoute } from '@/components/FormPage';
import { requestJson } from '@/components/quarters/api';
import { loadOpenQuarter } from '@/components/quarters/load-quarter';
import { ScheduleForm } from '@/components/quarters/ScheduleForm';
import type { Venue } from '@/lib/types';

export default function ScheduleFormPage({ params }: { params: Promise<{ id: string; scheduleId: string }> }) {
  const { id, scheduleId } = use(params);
  const load = useCallback(async () => {
    const [detail, { venues }] = await Promise.all([
      loadOpenQuarter(id),
      requestJson<{ venues: Venue[] }>('/api/venues'),
    ]);
    const schedule = scheduleId === 'new' ? null : detail.schedules.find((item) => item.id === scheduleId);
    if (schedule === undefined) throw new Error('Dữ liệu không hợp lệ');
    return { schedule, venues, defaultTargetPlayers: detail.config.defaultTargetPlayers };
  }, [id, scheduleId]);

  return (
    <FormRoute load={load} backHref={`/quarters/${id}`}>
      {({ schedule, venues, defaultTargetPlayers }, { close, reload }) => (
        <ScheduleForm
          quarterId={id}
          schedule={schedule}
          venues={venues}
          defaultTargetPlayers={defaultTargetPlayers}
          onClose={close}
          reload={reload}
        />
      )}
    </FormRoute>
  );
}
