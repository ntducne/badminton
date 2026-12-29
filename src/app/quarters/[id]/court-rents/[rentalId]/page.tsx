'use client';

import React, { use, useCallback } from 'react';
import { FormRoute } from '@/components/FormPage';
import { requestJson } from '@/components/quarters/api';
import { CourtRentalForm } from '@/components/treasury/CourtRentalForm';
import { loadOpenQuarter } from '@/components/treasury/loadOpenQuarter';
import type { CourtRental, Venue } from '@/lib/types';

export default function CourtRentalFormPage({ params }: { params: Promise<{ id: string; rentalId: string }> }) {
  const { id: quarterId, rentalId } = use(params);
  const load = useCallback(async () => {
    await loadOpenQuarter(quarterId);
    const [{ venues }, { rentals }] = await Promise.all([
      requestJson<{ venues: Venue[] }>('/api/venues'),
      rentalId === 'new'
        ? Promise.resolve({ rentals: [] as CourtRental[] })
        : requestJson<{ rentals: CourtRental[] }>(`/api/court-rentals?quarterId=${encodeURIComponent(quarterId)}`),
    ]);
    const rental = rentals.find((item) => item.id === rentalId && item.status !== 'CANCELLED') ?? null;
    if (rentalId !== 'new' && !rental) throw new Error('Dữ liệu không hợp lệ');
    return { venues, rental };
  }, [quarterId, rentalId]);

  return (
    <FormRoute load={load} backHref={`/quarters/${quarterId}`}>
      {({ venues, rental }, { close, reload }) => (
        <CourtRentalForm
          quarterId={quarterId}
          rental={rental}
          venues={venues}
          onClose={close}
          reload={reload}
        />
      )}
    </FormRoute>
  );
}
