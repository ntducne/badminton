'use client';

import React, { useState } from 'react';
import { FormPage } from '@/components/FormPage';
import { MoneyField } from '@/components/MoneyField';
import { fieldGridClass, TextField } from '@/components/session-costs/fields';
import { LABELS } from '@/lib/labels';
import type { Venue } from '@/lib/types';
import { requestJson, useSubmit } from './api';
import { NotesField } from './fields';
import { wholeNumber } from './quarter-format';

export function VenueForm({ venue, onClose, onConflict }: {
  venue: Venue | null;
  onClose: () => void;
  onConflict: () => Promise<unknown>;
}) {
  const [name, setName] = useState(venue?.name ?? '');
  const [address, setAddress] = useState(venue?.address ?? '');
  const [phone, setPhone] = useState(venue?.phone ?? '');
  const [googleMapUrl, setGoogleMapUrl] = useState(venue?.googleMapUrl ?? '');
  const [rate, setRate] = useState(venue ? String(venue.defaultHourlyRate) : '');
  const [notes, setNotes] = useState(venue?.notes ?? '');
  const { saving, error, submit } = useSubmit(onConflict);
  const defaultHourlyRate = wholeNumber(rate);

  const save = () => submit(async () => {
    await requestJson(
      venue ? `/api/venues/${venue.id}` : '/api/venues',
      venue ? 'PUT' : 'POST',
      {
        name: name.trim(),
        address: address.trim(),
        phone: phone.trim(),
        googleMapUrl: googleMapUrl.trim(),
        defaultHourlyRate,
        notes: notes.trim(),
      }
    );
    onClose();
  });

  return (
    <FormPage
      title={venue ? LABELS.editVenue : LABELS.addVenue}
      error={error}
      saving={saving}
      canSave={Boolean(name.trim()) && defaultHourlyRate !== null}
      onClose={onClose}
      onSave={save}
    >
      <div className={`${fieldGridClass} lg:grid-cols-3`}>
        <TextField label={LABELS.venueName} value={name} onChange={setName} />
        <MoneyField label={LABELS.hourlyRate} value={rate} onChange={setRate} />
        <TextField label={LABELS.phone} value={phone} onChange={setPhone} maxLength={30} isRequired={false} />
      </div>
      <div className={fieldGridClass}>
        <TextField label={LABELS.address} value={address} onChange={setAddress} maxLength={300} isRequired={false} />
        <TextField label={LABELS.mapLink} value={googleMapUrl} onChange={setGoogleMapUrl} maxLength={500} isRequired={false} />
      </div>
      <NotesField value={notes} onChange={setNotes} />
    </FormPage>
  );
}
