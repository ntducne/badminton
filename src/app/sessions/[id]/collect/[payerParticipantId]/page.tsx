'use client';

import React, { use, useCallback } from 'react';
import { SessionFormRoute } from '@/components/sessions/SessionForm';
import { SessionCollectSkeleton } from '@/components/skeletons/sessions';
import { requestJson } from '@/components/quarters/api';
import { CollectForm } from '@/components/session-costs/CollectForm';
import type { buildSessionSummary } from '@/lib/session-summary';

export default function SessionCollectPage({ params }: {
  params: Promise<{ id: string; payerParticipantId: string }>;
}) {
  const { id, payerParticipantId } = use(params);
  const load = useCallback(async () => {
    const summary = await requestJson<ReturnType<typeof buildSessionSummary>>(`/api/sessions/${id}/summary`);
    const group = summary.groups.find((item) => item.payerParticipantId === decodeURIComponent(payerParticipantId));
    if (!group) throw new Error('Không tìm thấy người thanh toán trong buổi đánh');
    if (summary.isPreview) throw new Error('Không tìm thấy khoản thanh toán');
    if (group.outstandingAmount <= 0) throw new Error('Khoản thanh toán đã hoàn tất');
    if (group.payments.length === 0) throw new Error('Không tìm thấy khoản thanh toán');
    return group;
  }, [id, payerParticipantId]);

  return (
    <SessionFormRoute load={load} skeleton={<SessionCollectSkeleton />} backHref={`/sessions/${id}/summary`}>
      {(group, close) => <CollectForm sessionId={id} group={group} onClose={close} />}
    </SessionFormRoute>
  );
}
