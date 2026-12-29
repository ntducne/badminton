'use client';

import React, { useEffect, useState } from 'react';
import { Select, SelectItem } from '@heroui/react';
import { SessionForm } from '@/components/sessions/SessionForm';
import { getErrorMessage } from '@/lib/errors';
import { LABELS } from '@/lib/labels';
import type { Session, ShuttlecockBatch } from '@/lib/types';
import { ballsLeft, saveShuttle, type CostChange } from './costs';
import { shuttleFieldsClass } from '@/components/sessions/layout';
import { NumberField, selectClassNames } from './fields';
import { newStamp } from './useSaveCosts';

export function ShuttleForm({ session, usage, error, saving, onClose, onSave }: {
  session: Session;
  usage?: Session['shuttleUsages'][number];
  error: string;
  saving: boolean;
  onClose: () => void;
  onSave: (change: (current: Session) => CostChange) => void;
}) {
  const [batches, setBatches] = useState<ShuttlecockBatch[]>([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [batchId, setBatchId] = useState(usage?.batchId ?? '');
  const [balls, setBalls] = useState(usage ? String(usage.ballsUsed) : '');

  useEffect(() => {
    let active = true;
    fetch('/api/shuttle')
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (active) setBatches((data.batches as ShuttlecockBatch[]).filter((batch) => batch.remainingBalls > 0));
      })
      .catch((reason: unknown) => {
        if (active) setLoadError(getErrorMessage(reason));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const batch = batches.find((item) => item.id === batchId);
  const left = batch ? ballsLeft(batch, session.shuttleUsages || [], usage?.id) : 0;
  const count = Number(balls);
  const canSave = Boolean(batch) && Number.isInteger(count) && count > 0 && count <= Math.min(left, 1000);

  const submit = () => {
    if (!batch) return;
    const stamp = newStamp();
    const form = { id: usage?.id, batchId: batch.id, brandName: batch.brandName, ballsUsed: count };
    onSave((current) => saveShuttle(current, form, stamp));
  };

  return (
    <SessionForm
      title="Cầu Lông & Trừ Kho"
      error={error || loadError}
      saving={saving}
      canSave={canSave}
      onClose={onClose}
      onSave={submit}
    >
      <div className={shuttleFieldsClass}>
        <Select
          label={LABELS.batch}
          labelPlacement="outside"
          placeholder=" "
          isLoading={loading}
          isRequired
          disallowEmptySelection
          selectedKeys={batch ? [batch.id] : []}
          onSelectionChange={(keys) => setBatchId(keys === 'all' ? '' : String([...keys][0] ?? ''))}
          variant="bordered"
          classNames={selectClassNames}
        >
          {batches.map((item) => {
            const text = `${item.brandName} (${item.batchCode}) · ${ballsLeft(item, session.shuttleUsages || [], usage?.id)} quả`;
            return <SelectItem key={item.id} textValue={text}>{text}</SelectItem>;
          })}
        </Select>
        <NumberField
          label={LABELS.ballCount}
          value={balls}
          onChange={setBalls}
          min={1}
          max={batch ? left : undefined}
          description={batch ? `${left} quả` : undefined}
        />
      </div>
    </SessionForm>
  );
}
