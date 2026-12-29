'use client';

import React, { use, useCallback } from 'react';
import { FormRoute } from '@/components/FormPage';
import { requestJson } from '@/components/quarters/api';
import { VenueForm } from '@/components/quarters/VenueForm';
import type { Venue } from '@/lib/types';

export default function VenueFormPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { id } = use(params);
  const { next } = use(searchParams);
  const backHref = typeof next === 'string' && next.startsWith('/quarters/') ? next : '/quarters';
  const load = useCallback(async () => {
    if (id === 'new') return null;
    const { venues } = await requestJson<{ venues: Venue[] }>('/api/venues');
    const venue = venues.find((item) => item.id === id);
    if (!venue) throw new Error('Dữ liệu không hợp lệ');
    return venue;
  }, [id]);

  return (
    <FormRoute load={load} backHref={backHref}>
      {(venue, { close, reload }) => <VenueForm venue={venue} onClose={close} onConflict={reload} />}
    </FormRoute>
  );
}
