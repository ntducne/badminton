'use client';

import React from 'react';
import { Button, Input, Select, SelectItem } from '@heroui/react';
import { Plus, QrCode, Trash2 } from 'lucide-react';
import { GenderRadio } from '@/components/GenderRadio';
import { LinkButton } from '@/components/LinkButton';
import { flatButtonClass, iconSize, inputClassNames, primaryButtonClass, quietIconButtonClass, selectClassNames } from '@/components/styles';
import { DataRow, Panel, StatusBadge } from '@/components/ui';
import { DEFAULT_GUEST_FEMALE_SURCHARGE, formatMoney } from '@/lib/calculations';
import { LABELS } from '@/lib/labels';
import type { Gender, Session, SessionParticipant } from '@/lib/types';

export type GuestDraft = { name: string; phone: string; gender: Gender | ''; payerId: string };

export const emptyGuest: GuestDraft = { name: '', phone: '', gender: '', payerId: '' };

export function GuestPanel({ session, canManage, guest, adding, onChange, onAdd, onRemove, qrHref }: {
  session: Session;
  canManage: boolean;
  guest: GuestDraft;
  adding: boolean;
  onChange: React.Dispatch<React.SetStateAction<GuestDraft>>;
  onAdd: (event: React.FormEvent) => void;
  onRemove: (participantId: string) => void;
  qrHref: (participant: SessionParticipant) => string;
}) {
  const guests = session.participants.filter((participant) => participant.isGuest);

  return (
    <Panel flush title={`Khách Giao Lưu (${guests.length})`}>
      <div className="space-y-3 px-3.5 py-3">
        <p className="text-xs leading-snug text-muted tabular-nums">
          Phụ thu: +{formatMoney(session.guestSurcharge)} ({LABELS.male}) · +{formatMoney(session.guestFemaleSurcharge ?? DEFAULT_GUEST_FEMALE_SURCHARGE)} ({LABELS.female}) / khách
        </p>
        {canManage && (
          <form onSubmit={onAdd} className="grid min-w-0 items-end gap-2.5 min-[520px]:grid-cols-2">
            <Input
              size="sm"
              placeholder="Tên khách giao lưu (VD: Tuấn giao lưu)"
              value={guest.name}
              onValueChange={(name) => onChange((previous) => ({ ...previous, name }))}
              variant="bordered"
              className="min-w-0"
              classNames={inputClassNames}
            />
            <Input
              size="sm"
              placeholder="SĐT (tùy chọn)"
              value={guest.phone}
              onValueChange={(phone) => onChange((previous) => ({ ...previous, phone }))}
              variant="bordered"
              className="hidden min-w-0 sm:block"
              classNames={inputClassNames}
            />
            <GenderRadio value={guest.gender} onChange={(gender) => onChange((previous) => ({ ...previous, gender }))} isRequired />
            <Select
              aria-label={LABELS.payer}
              placeholder={LABELS.payer}
              selectedKeys={guest.payerId ? [guest.payerId] : []}
              onSelectionChange={(keys) => onChange((previous) => ({ ...previous, payerId: keys === 'all' ? '' : String([...keys][0] ?? '') }))}
              disabledKeys={session.participants.filter((person) => person.paidByParticipantId).map((person) => person.id)}
              variant="bordered"
              size="sm"
              className="min-w-0"
              classNames={selectClassNames}
            >
              {session.participants.map((person) => <SelectItem key={person.id}>{person.userName}</SelectItem>)}
            </Select>
            <Button
              type="submit"
              isDisabled={!guest.name.trim() || !guest.gender}
              isLoading={adding}
              startContent={!adding && <Plus size={iconSize} />}
              className={`${primaryButtonClass} w-full min-[520px]:col-span-2 min-[520px]:w-fit min-[520px]:justify-self-end`}
            >
              Thêm Guest
            </Button>
          </form>
        )}
      </div>
      <div className="divide-y divide-line border-t border-line">
        {guests.length === 0 ? (
          <p className="px-3.5 py-3 text-sm text-muted">Chưa có khách giao lưu nào.</p>
        ) : guests.map((person) => (
          <DataRow
            key={person.id}
            title={
              <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                <span className="min-w-0">{person.userName}</span>
                <StatusBadge tone="warning">Guest</StatusBadge>
              </span>
            }
            subtitle={<span className="tabular-nums">Phải nộp: {formatMoney(person.totalCost || 0)}</span>}
            trailing={
              <div className="flex items-center gap-1">
                <LinkButton href={qrHref(person)} className={flatButtonClass}>
                  <QrCode size={iconSize} />
                  Mã QR
                </LinkButton>
                {canManage && (
                  <Button
                    isIconOnly
                    variant="light"
                    onPress={() => onRemove(person.id)}
                    className={`${quietIconButtonClass} text-danger! hover:bg-danger-soft`}
                  >
                    <Trash2 size={iconSize} />
                  </Button>
                )}
              </div>
            }
          />
        ))}
      </div>
    </Panel>
  );
}
