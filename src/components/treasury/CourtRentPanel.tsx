'use client';

import React, { useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@heroui/react';
import { Plus } from 'lucide-react';
import type { Confirm } from '@/components/confirm';
import { requestJson } from '@/components/quarters/api';
import { iconSize, primaryButtonClass } from '@/components/styles';
import { formatDate, formatRange } from '@/components/quarters/quarter-format';
import { SpendRowsSkeleton } from '@/components/skeletons';
import { Alert, SectionHeader } from '@/components/ui';
import { LABELS } from '@/lib/labels';
import type { CourtRental, Payment } from '@/lib/types';
import { SpendList } from './SpendList';
import { useCancelSpend } from './useCancelSpend';
import { useLatest } from './useLatest';

export function CourtRentPanel({ quarterId, canManage, confirm, onChange }: {
  quarterId: string;
  canManage: boolean;
  confirm: Confirm;
  onChange: () => Promise<void>;
}) {
  const router = useRouter();
  const load = useCallback(async () => {
    const query = `quarterId=${encodeURIComponent(quarterId)}`;
    const [{ rentals }, { payments }] = await Promise.all([
      requestJson<{ rentals: CourtRental[] }>(`/api/court-rentals?${query}`),
      requestJson<{ payments: Payment[] }>(`/api/payments?${query}`),
    ]);
    return { rentals, payments };
  }, [quarterId]);
  const { data, error, reload: reloadRentals } = useLatest(load);
  const reload = () => Promise.all([reloadRentals(), onChange()]);
  const { cancelling, cancel } = useCancelSpend('/api/court-rentals', confirm, reload);

  const formHref = (id: string) => `/quarters/${quarterId}/court-rents/${id}`;

  return (
    <section className="min-w-0 space-y-2.5">
      <SectionHeader title={LABELS.courtExpense}>
        {canManage && (
          <Button startContent={<Plus size={iconSize} />} as={Link} href={formHref('new')} className={primaryButtonClass}>
            {LABELS.addCourtRent}
          </Button>
        )}
      </SectionHeader>
      {error && <Alert tone="danger">{error}</Alert>}
      {!data && !error && <SpendRowsSkeleton withActions={canManage} />}
      {data && <SpendList
        label={LABELS.courtExpense}
        leadingColumns={[
          {
            key: 'venueName',
            label: LABELS.venueName,
            className: '[overflow-wrap:anywhere]',
            render: (rental) => <span className="font-semibold">{rental.venueName}</span>,
          },
          {
            key: 'startDate',
            label: LABELS.startDate,
            className: 'whitespace-nowrap tabular-nums',
            render: (rental) => formatDate(rental.periodStart),
          },
          {
            key: 'endDate',
            label: LABELS.endDate,
            className: 'whitespace-nowrap tabular-nums',
            render: (rental) => formatDate(rental.periodEnd),
          },
        ]}
        records={data.rentals}
        payments={data.payments}
        emptyText={LABELS.noCourtRent}
        titleOf={(rental) => rental.venueName}
        dateOf={(rental) => formatRange(rental.periodStart, rental.periodEnd)}
        canManage={canManage}
        busy={cancelling}
        onEdit={(rental) => router.push(formHref(rental.id))}
        onCancel={(rental) => cancel(rental, rental.venueName)}
      />}
    </section>
  );
}
