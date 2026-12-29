'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Select, SelectItem } from '@heroui/react';
import { Plus } from 'lucide-react';
import { useConfirm } from '@/components/confirm';
import { LinkButton } from '@/components/LinkButton';
import { fieldLabelClass, flatButtonClass, iconSize, quietIconButtonClass, selectClassNames } from '@/components/styles';
import { LABELS } from '@/lib/labels';
import type { Venue } from '@/lib/types';
import { requestJson, useSubmit } from './api';
import { RowActions } from './fields';

export function VenueField({ venues, venueId, onChoose, onDelete, formPath, reload }: {
  venues: Venue[];
  venueId: string;
  onChoose: (venue: Venue) => void;
  onDelete: () => void;
  formPath: string;
  reload: () => Promise<unknown>;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const { saving, submit } = useSubmit(reload);
  const chosen = venues.find((item) => item.id === venueId);
  const venueHref = (id: string) => `/quarters/venues/${id}?next=${encodeURIComponent(formPath)}`;

  const remove = async (venue: Venue) => {
    const { confirmed } = await confirm({ message: LABELS.confirmDeleteVenue(venue.name), tone: 'danger' });
    if (!confirmed) return;
    await submit(async () => {
      await requestJson(`/api/venues/${venue.id}`, 'DELETE');
      onDelete();
      await reload();
    }, true);
  };

  if (venues.length === 0) {
    return (
      <div className="space-y-1.5">
        <span className={`block ${fieldLabelClass}`}>{LABELS.court}</span>
        <LinkButton href={venueHref('new')} className={`${flatButtonClass} w-full`}>
          <Plus size={iconSize} />
          {LABELS.addVenue}
        </LinkButton>
      </div>
    );
  }
  return (
    <div className="flex items-end gap-1 min-w-0">
      <Select
        label={LABELS.court}
        labelPlacement="outside"
        placeholder=" "
        selectedKeys={chosen ? [chosen.id] : []}
        onSelectionChange={(keys) => {
          if (keys === 'all') return;
          const venue = venues.find((item) => item.id === String([...keys][0]));
          if (venue) onChoose(venue);
        }}
        disallowEmptySelection
        isRequired
        variant="bordered"
        className="flex-1 min-w-0"
        classNames={selectClassNames}
      >
        {venues.map((venue) => <SelectItem key={venue.id}>{venue.name}</SelectItem>)}
      </Select>
      <Button
        as={Link}
        href={venueHref('new')}
        isIconOnly
        variant="light"
        aria-label={LABELS.addVenue}
        title={LABELS.addVenue}
        className={quietIconButtonClass}
      >
        <Plus size={iconSize} />
      </Button>
      {chosen && (
        <RowActions onEdit={() => router.push(venueHref(chosen.id))} onDelete={() => remove(chosen)} isDisabled={saving} />
      )}
    </div>
  );
}
