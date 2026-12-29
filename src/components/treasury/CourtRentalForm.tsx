'use client';

import React, { useState } from 'react';
import { DateField, NotesField } from '@/components/quarters/fields';
import { useActiveUsers } from '@/components/CollectorSelect';
import { requestJson, useSubmit } from '@/components/quarters/api';
import { wholeNumber } from '@/components/quarters/quarter-format';
import { VenueField } from '@/components/quarters/VenueField';
import { FormPage } from '@/components/FormPage';
import { MoneyField } from '@/components/MoneyField';
import { fieldGridClass, TextField } from '@/components/session-costs/fields';
import { LABELS } from '@/lib/labels';
import type { CourtRental, Venue } from '@/lib/types';
import { FundingFields } from './FundingFields';
import { courtRentalBody, type Funding } from './money-format';

export function CourtRentalForm({ quarterId, rental, venues, onClose, reload }: {
  quarterId: string;
  rental: CourtRental | null;
  venues: Venue[];
  onClose: () => void;
  reload: () => Promise<unknown>;
}) {
  const [venueId, setVenueId] = useState(rental?.venueId ?? '');
  const [periodStart, setPeriodStart] = useState(rental?.periodStart ?? '');
  const [periodEnd, setPeriodEnd] = useState(rental?.periodEnd ?? '');
  const [amount, setAmount] = useState(rental ? String(rental.amount) : '');
  const [funding, setFunding] = useState<Funding>({ isPaidFromTreasury: true, payerUserId: '' });
  const [notes, setNotes] = useState(rental?.notes ?? '');
  const users = useActiveUsers(true);
  const { saving, error, submit } = useSubmit(reload);

  const money = wholeNumber(amount, 1);
  const invalidRange = Boolean(periodStart && periodEnd && periodEnd < periodStart);
  const validPeriod = Boolean(periodStart && periodEnd) && !invalidRange;
  const canSave = rental
    ? validPeriod
    : validPeriod && Boolean(venueId) && money !== null && (funding.isPaidFromTreasury || Boolean(funding.payerUserId));

  const save = () => submit(async () => {
    if (rental) {
      await requestJson(`/api/court-rentals/${rental.id}`, 'PUT', {
        version: rental.version,
        periodStart,
        periodEnd,
        notes: notes.trim(),
      });
    } else {
      await requestJson('/api/court-rentals', 'POST', courtRentalBody({
        quarterId, venueId, periodStart, periodEnd, amount: money!, funding, notes,
      }));
    }
    onClose();
  });

  return (
    <FormPage
      title={rental ? LABELS.editCourtRent : LABELS.addCourtRent}
      error={error}
      saving={saving}
      canSave={canSave}
      onClose={onClose}
      onSave={save}
    >
      <div className={fieldGridClass}>
        {rental ? (
          <TextField label={LABELS.court} value={rental.venueName} onChange={() => undefined} isDisabled />
        ) : (
          <VenueField
            venues={venues}
            venueId={venueId}
            onChoose={(venue) => setVenueId(venue.id)}
            onDelete={() => setVenueId('')}
            formPath={`/quarters/${quarterId}/court-rents/new`}
            reload={reload}
          />
        )}
        <MoneyField
          label={LABELS.amount}
          value={amount}
          onChange={setAmount}
          isDisabled={Boolean(rental)}
        />
        <DateField label={LABELS.startDate} value={periodStart} onChange={setPeriodStart} />
        <DateField
          label={LABELS.endDate}
          value={periodEnd}
          onChange={setPeriodEnd}
          error={invalidRange ? LABELS.endDateBeforeStart : undefined}
        />
        {!rental && <FundingFields users={users} value={funding} onChange={setFunding} />}
      </div>
      <NotesField value={notes} onChange={setNotes} />
    </FormPage>
  );
}
