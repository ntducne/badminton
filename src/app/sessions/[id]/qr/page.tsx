'use client';

import React, { use, useCallback } from 'react';
import { SessionFormRoute } from '@/components/sessions/SessionForm';
import { SessionQrSkeleton } from '@/components/skeletons/sessions';
import { requestJson } from '@/components/quarters/api';
import { VietQRPage } from '@/components/VietQRPage';
import type { buildSessionSummary } from '@/lib/session-summary';
import type { Session } from '@/lib/types';

type Query = { paymentId?: string; participantId?: string; payerParticipantId?: string; tab?: string };

export default function SessionQrPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Query>;
}) {
  const { id } = use(params);
  const { paymentId, participantId, payerParticipantId, tab } = use(searchParams);

  const load = useCallback(async () => {
    if (payerParticipantId) {
      const summary = await requestJson<ReturnType<typeof buildSessionSummary>>(`/api/sessions/${id}/summary`);
      const group = summary.groups.find((item) => item.payerParticipantId === payerParticipantId);
      if (!group) throw new Error('Không tìm thấy người thanh toán trong buổi đánh');
      return {
        payerName: group.payerName,
        amount: group.outstandingAmount,
        description: `${group.payerName} ${summary.session.sessionCode}`.slice(0, 80),
        sessionId: id,
        payerParticipantId,
      };
    }
    const { session } = await requestJson<{ session: Session }>(`/api/sessions/${id}`);
    const participant = session.participants.find((item) => (
      paymentId ? item.paymentId === paymentId : item.id === participantId
    ));
    if (!participant) {
      throw new Error(paymentId ? 'Không tìm thấy khoản thanh toán' : 'Không tìm thấy thông tin thành viên trong buổi');
    }
    return {
      payerName: participant.userName,
      amount: participant.debtAmount > 0 ? participant.debtAmount : participant.totalCost,
      description: `${participant.userName} nop ${session.sessionCode || 'buoi cau long'}`,
      paymentId: participant.paymentId,
    };
  }, [id, paymentId, participantId, payerParticipantId]);

  const backHref = payerParticipantId
    ? `/sessions/${id}/summary`
    : `/sessions/${id}${tab === 'settlement' ? '?tab=settlement' : ''}`;

  return (
    <SessionFormRoute load={load} skeleton={<SessionQrSkeleton />} backHref={backHref} managerOnly={false} showBack={false}>
      {(data, close) => <VietQRPage {...data} onClose={close} />}
    </SessionFormRoute>
  );
}
