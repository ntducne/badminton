'use client';

import React, { useState } from 'react';
import { Select, SelectItem } from '@heroui/react';
import { FormPage } from '@/components/FormPage';
import { MoneyField } from '@/components/MoneyField';
import { requestJson, useSubmit } from '@/components/quarters/api';
import { NotesField } from '@/components/quarters/fields';
import { fieldGridClass } from '@/components/session-costs/fields';
import { selectClassNames } from '@/components/styles';
import { LABELS } from '@/lib/labels';
import type { MemberReport, Quarter } from '@/lib/types';

export function MemberForm({ quarter, member, people, onClose, reload }: {
  quarter: Quarter;
  member: MemberReport | null;
  people: Array<{ id: string; name: string }>;
  onClose: () => void;
  reload: () => Promise<void>;
}) {
  const [userId, setUserId] = useState(member?.userId ?? '');
  const [fee, setFee] = useState(member?.fixedCourtFee ? String(member.fixedCourtFee) : '');
  const [paid, setPaid] = useState(member?.paidCourtFee ? String(member.paidCourtFee) : '');
  const [notes, setNotes] = useState('');
  const { saving, error, submit } = useSubmit(reload);

  const save = () => submit(async () => {
    const body = { fixedCourtFee: Number(fee), paidAmount: Number(paid), notes: notes.trim() || undefined };
    if (member) await requestJson(`/api/members/${member.id}`, 'PUT', body);
    else await requestJson('/api/members', 'POST', { quarterId: quarter.id, userId, ...body });
    onClose();
  });

  return (
    <FormPage
      title={member ? LABELS.editUser : LABELS.addUser}
      description={member ? `Cập nhật thành viên trong ${quarter.name}` : `Gia nhập vào ${quarter.name}`}
      error={error}
      saving={saving}
      canSave={Boolean(userId)}
      onClose={onClose}
      onSave={save}
    >
      <div className={`${fieldGridClass} lg:grid-cols-3`}>
        <Select
          label={LABELS.members}
          labelPlacement="outside"
          placeholder=" "
          selectedKeys={userId ? [userId] : []}
          onSelectionChange={(keys) => setUserId(keys === 'all' ? '' : String([...keys][0] ?? ''))}
          disallowEmptySelection
          isRequired
          isDisabled={Boolean(member)}
          variant="bordered"
          className="sm:col-span-2 lg:col-span-1"
          classNames={selectClassNames}
        >
          {people.map((person) => <SelectItem key={person.id}>{person.name}</SelectItem>)}
        </Select>
        <MoneyField label="Tiền sân quý (VNĐ)" placeholder="0" isRequired={false} value={fee} onChange={setFee} />
        <MoneyField label="Tiền đã nộp (VNĐ)" placeholder="0" isRequired={false} value={paid} onChange={setPaid} />
      </div>
      <NotesField value={notes} onChange={setNotes} />
    </FormPage>
  );
}
