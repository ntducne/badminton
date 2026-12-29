'use client';

import React, { useState } from 'react';
import { CollectorSelect, useActiveUsers } from '@/components/CollectorSelect';
import { SessionForm } from '@/components/sessions/SessionForm';
import { formatMoneyThousand } from '@/lib/calculations';
import { getErrorMessage } from '@/lib/errors';
import { LABELS } from '@/lib/labels';
import type { buildSessionSummary } from '@/lib/session-summary';

type Group = ReturnType<typeof buildSessionSummary>['groups'][number];

const newRequestId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function CollectForm({ sessionId, group, onClose }: {
  sessionId: string;
  group: Group;
  onClose: () => void;
}) {
  const [requestId] = useState(newRequestId);
  const [collectorId, setCollectorId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const users = useActiveUsers(true);

  const handleCollect = async () => {
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch(`/api/sessions/${sessionId}/collect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-request-id': requestId },
        body: JSON.stringify({
          payments: group.payments.map(({ paymentId, version }) => ({ paymentId, version })),
          method: 'BANK_TRANSFER',
          collectedByUserId: collectorId || undefined,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Thao tác không thành công');
      onClose();
    } catch (reason: unknown) {
      setError(getErrorMessage(reason));
      setSubmitting(false);
    }
  };

  return (
    <SessionForm
      title={LABELS.paid}
      description={<span className="tabular-nums">{`${group.payerName} · ${formatMoneyThousand(group.outstandingAmount)}k`}</span>}
      error={error}
      saving={submitting}
      canSave
      saveLabel="Xác nhận"
      onClose={onClose}
      onSave={handleCollect}
    >
      <CollectorSelect users={users} value={collectorId} onChange={setCollectorId} />
    </SessionForm>
  );
}
