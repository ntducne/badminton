'use client';

import React, { useState } from 'react';
import { SessionForm } from '@/components/sessions/SessionForm';
import { LABELS } from '@/lib/labels';
import type { Session, SessionDrink, SessionExpense } from '@/lib/types';
import {
  attendees, drinkTotal, initialSelection, participantOfUser, saveDrink, saveExpense, usedByValue, type CostChange,
} from './costs';
import { MoneyField } from '@/components/MoneyField';
import { itemFieldsClass } from '@/components/sessions/layout';
import { NumberField, PayerSelect, TextField, UsedByField } from './fields';
import { newStamp } from './useSaveCosts';

export type ItemTarget =
  | { kind: 'drink'; item?: SessionDrink }
  | { kind: 'expense'; item?: SessionExpense };

export function ItemForm({ session, target, error, saving, onClose, onSave }: {
  session: Session;
  target: ItemTarget;
  error: string;
  saving: boolean;
  onClose: () => void;
  onSave: (change: (current: Session) => CostChange) => void;
}) {
  const people = attendees(session.participants);
  const ids = people.map((person) => person.id);
  const [name, setName] = useState(
    target.kind === 'drink' ? target.item?.drinkName ?? '' : target.item?.title ?? ''
  );
  const [quantity, setQuantity] = useState(
    target.kind === 'drink' ? String(target.item?.quantity ?? 1) : ''
  );
  const [price, setPrice] = useState(() => {
    const value = target.kind === 'drink' ? target.item?.unitPrice : target.item?.amount;
    return value === undefined ? '' : String(value);
  });
  const [selected, setSelected] = useState(() => initialSelection(
    ids,
    target.kind === 'drink'
      ? target.item?.assignedParticipants?.map((share) => share.participantId)
      : target.item?.splitParticipantIds
  ));
  const [payerId, setPayerId] = useState(() => {
    const linked = (session.advances || []).find((advance) => target.item && advance.expenseId === target.item.id);
    return linked ? participantOfUser(session.participants, linked.userId)?.id ?? '' : '';
  });

  const money = Number(price);
  const count = Number(quantity);
  const validMoney = price !== '' && Number.isInteger(money) && money >= 0;
  const validCount = target.kind === 'expense' || (count > 0 && count <= 1000);
  const total = target.kind === 'drink' ? drinkTotal(count, money) : money;
  const canSave = Boolean(name.trim()) && validMoney && validCount && selected.length > 0
    && (!payerId || total > 0);

  const submit = () => {
    const stamp = newStamp();
    const shared = { id: target.item?.id, name: name.trim(), usedBy: usedByValue(ids, selected), payerId };
    onSave((current) => (target.kind === 'drink'
      ? saveDrink(current, { ...shared, quantity: count, unitPrice: money }, stamp)
      : saveExpense(current, { ...shared, amount: money }, stamp)));
  };

  return (
    <SessionForm
      title={target.kind === 'drink' ? 'Nước Uống' : LABELS.otherCosts}
      error={error}
      saving={saving}
      canSave={canSave}
      onClose={onClose}
      onSave={submit}
    >
      <div className={itemFieldsClass}>
        <div className="grid min-w-0 gap-x-3 gap-y-4 self-start sm:grid-cols-2">
          <div className="min-w-0 sm:col-span-2">
            <TextField label={LABELS.name} value={name} onChange={setName} />
          </div>
          {target.kind === 'drink' ? (
            <>
              <NumberField label={LABELS.quantity} value={quantity} onChange={setQuantity} max={1000} step="any" />
              <MoneyField label={LABELS.unitPrice} value={price} onChange={setPrice} />
            </>
          ) : (
            <div className="min-w-0 sm:col-span-2">
              <MoneyField label={LABELS.amount} value={price} onChange={setPrice} />
            </div>
          )}
          <div className="min-w-0 sm:col-span-2">
            <PayerSelect participants={session.participants} value={payerId} onChange={setPayerId} />
          </div>
        </div>
        <div className="min-w-0 border-t border-line pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
          <UsedByField people={people} selected={selected} onChange={setSelected} />
        </div>
      </div>
    </SessionForm>
  );
}
