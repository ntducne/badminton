'use client';

import React, { useState } from 'react';
import { FormPage } from '@/components/FormPage';
import { addToast, Input, Select, SelectItem, Switch } from '@heroui/react';
import { MoneyField } from '@/components/MoneyField';
import { fieldGridClass, NumberField } from '@/components/session-costs/fields';
import { inputClassNames, selectClassNames } from '@/components/styles';
import { LABELS } from '@/lib/labels';
import type { SchedulePlan, Venue } from '@/lib/types';
import { requestJson, useSubmit } from './api';
import { TimeField } from './fields';
import {
  MAX_COURTS, parseCourtNames, scheduleCourtNames, scheduleUpdateMessage, wholeNumber, WEEKDAY_ORDER,
} from './quarter-format';
import { VenueField } from './VenueField';

export function ScheduleForm({ quarterId, schedule, venues, defaultTargetPlayers, onClose, reload }: {
  quarterId: string;
  schedule: SchedulePlan | null;
  venues: Venue[];
  defaultTargetPlayers?: number;
  onClose: () => void;
  reload: () => Promise<void>;
}) {
  const [venueId, setVenueId] = useState(schedule?.venueId ?? '');
  const [dayOfWeek, setDayOfWeek] = useState(schedule ? String(schedule.dayOfWeek) : '');
  const [startTime, setStartTime] = useState(schedule?.startTime ?? '18:00');
  const [endTime, setEndTime] = useState(schedule?.endTime ?? '20:00');
  const [courts, setCourts] = useState(schedule ? scheduleCourtNames(schedule).join(', ') : '');
  const [price, setPrice] = useState(schedule ? String(schedule.estimatedHourlyPrice) : '');
  const [target, setTarget] = useState(String(schedule?.targetPlayers ?? defaultTargetPlayers ?? ''));
  const [isActive, setIsActive] = useState(schedule?.isActive ?? true);
  const { saving, error, submit } = useSubmit(reload);

  const names = parseCourtNames(courts);
  const estimatedHourlyPrice = wholeNumber(price);
  const targetPlayers = wholeNumber(target, 1, 100);
  const invalidTime = Boolean(startTime && endTime && endTime <= startTime);
  const canSave = Boolean(venueId && dayOfWeek && startTime && endTime) && !invalidTime
    && names.length > 0 && names.length <= MAX_COURTS && names.join(', ').length <= 300
    && estimatedHourlyPrice !== null && targetPlayers !== null;

  const chooseVenue = (venue: Venue) => {
    setVenueId(venue.id);
    setPrice(String(venue.defaultHourlyRate));
  };

  const save = () => submit(async () => {
    const body = {
      venueId,
      dayOfWeek: Number(dayOfWeek),
      startTime,
      endTime,
      numberOfCourts: names.length,
      courtNumbers: names.join(', '),
      targetPlayers,
      estimatedHourlyPrice,
    };
    const base = `/api/quarters/${quarterId}/schedules`;
    if (schedule) {
      const result = await requestJson<{ updatedSessionIds: string[]; skippedSessions: unknown[] }>(
        `${base}/${schedule.id}`, 'PUT', { ...body, isActive }
      );
      const message = scheduleUpdateMessage(result.updatedSessionIds.length, result.skippedSessions.length);
      if (message) addToast({ title: message, color: 'success' });
    } else {
      await requestJson(base, 'POST', body);
    }
    onClose();
  });

  return (
    <FormPage
      title={schedule ? LABELS.editSchedule : LABELS.addSchedule}
      error={error}
      saving={saving}
      canSave={canSave}
      onClose={onClose}
      onSave={save}
    >
      <div className="grid min-w-0 items-start gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <VenueField
          venues={venues}
          venueId={venueId}
          onChoose={chooseVenue}
          onDelete={() => setVenueId('')}
          formPath={`/quarters/${quarterId}/schedules/${schedule?.id ?? 'new'}`}
          reload={reload}
        />
        <Select
          label={LABELS.weekday}
          labelPlacement="outside"
          placeholder=" "
          selectedKeys={dayOfWeek ? [dayOfWeek] : []}
          onSelectionChange={(keys) => {
            if (keys !== 'all') setDayOfWeek(String([...keys][0] ?? ''));
          }}
          disallowEmptySelection
          isRequired
          variant="bordered"
          classNames={selectClassNames}
        >
          {WEEKDAY_ORDER.map((day) => <SelectItem key={String(day)}>{LABELS.weekdays[day]}</SelectItem>)}
        </Select>
      </div>
      <div className={`${fieldGridClass} items-start`}>
        <div className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-1.5">
          <TimeField label={LABELS.startTime} value={startTime} onChange={setStartTime} />
          <TimeField label={LABELS.endTime} value={endTime} onChange={setEndTime} />
          {invalidTime && <p className="col-span-2 text-xs text-danger">{LABELS.endTimeBeforeStart}</p>}
        </div>
        <Input
          label={LABELS.courtNumbers}
          labelPlacement="outside"
          placeholder={LABELS.courtNumbersExample}
          value={courts}
          onValueChange={setCourts}
          maxLength={300}
          isRequired
          variant="bordered"
          classNames={inputClassNames}
        />
      </div>
      <div className={`${fieldGridClass}${schedule ? ' items-end lg:grid-cols-3' : ''}`}>
        <MoneyField label={LABELS.hourlyRate} value={price} onChange={setPrice} />
        <NumberField label={LABELS.targetPlayers} value={target} onChange={setTarget} min={1} max={100} />
        {schedule && (
          <Switch isSelected={isActive} onValueChange={setIsActive} classNames={{ base: 'm-0 min-h-11 min-w-11 md:min-h-9', label: 'text-sm text-ink' }}>
            {LABELS.inUse}
          </Switch>
        )}
      </div>
    </FormPage>
  );
}
