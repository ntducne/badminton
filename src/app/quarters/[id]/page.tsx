'use client';

import React, { use, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@heroui/react';
import { useConfirm } from '@/components/confirm';
import { BackButton } from '@/components/BackButton';
import { Navbar } from '@/components/Navbar';
import { requestJson, useSubmit } from '@/components/quarters/api';
import { ConfigPanel } from '@/components/quarters/ConfigPanel';
import { QuarterMembersPanel } from '@/components/members/QuarterMembersPanel';
import { DaysOffPanel } from '@/components/quarters/DaysOffPanel';
import { flatButtonClass, mainClass, primaryButtonClass, quarterScheduleClass } from '@/components/styles';
import type { QuarterDetail } from '@/components/quarters/load-quarter';
import { formatRange, QUARTER_STATUS } from '@/components/quarters/quarter-format';
import { SchedulePanel } from '@/components/quarters/SchedulePanel';
import { QuarterDetailSkeleton } from '@/components/skeletons';
import { Alert, Metric, MetricStrip, PageHeader, StatusBadge } from '@/components/ui';
import { CourtRentPanel } from '@/components/treasury/CourtRentPanel';
import { useQuarterAction } from '@/components/useQuarterAction';
import type { AuthSessionUser } from '@/lib/auth';
import { formatMoney } from '@/lib/calculations';
import { getErrorMessage } from '@/lib/errors';
import { LABELS } from '@/lib/labels';
import { isManager } from '@/lib/policy';
import { isQuarterFrozen } from '@/lib/session-state';

type Data = { detail: QuarterDetail; user: AuthSessionUser | null };

export default function QuarterDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const confirm = useConfirm();

  const load = useCallback(async () => {
    try {
      const [detail, { user }] = await Promise.all([
        requestJson<QuarterDetail>(`/api/quarters/${id}`),
        requestJson<{ user: AuthSessionUser | null }>('/api/auth/me'),
      ]);
      setData({ detail, user });
      setError('');
    } catch (reason: unknown) {
      setError(getErrorMessage(reason));
    }
  }, [id]);

  useEffect(() => {
    const timeout = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timeout);
  }, [load]);

  const quarter = data?.detail.quarter;
  const settlement = useQuarterAction(id, quarter?.name ?? '', confirm, load);
  const { saving, submit } = useSubmit(load);
  const canManage = data?.user ? isManager(data.user) : false;
  const canEdit = canManage && Boolean(quarter) && !isQuarterFrozen(quarter!);

  const activate = async () => {
    const { confirmed } = await confirm({ message: LABELS.confirmActivate(quarter?.name ?? '') });
    if (!confirmed) return;
    await submit(async () => {
      await requestJson(`/api/quarters/${id}/activate`, 'POST');
      await load();
    }, true);
  };

  const remove = async () => {
    const { confirmed } = await confirm({ message: LABELS.confirmDelete(quarter?.name ?? ''), tone: 'danger' });
    if (!confirmed) return;
    await submit(async () => {
      await requestJson(`/api/quarters/${id}`, 'DELETE');
      router.push('/quarters');
    }, true);
  };

  const settle = (action: 'SETTLE' | 'REOPEN' | 'CLOSE') => submit(() => settlement(action), true);

  const actions = quarter && canManage ? (
    <>
      <Button as="a" href={`/api/quarters/${id}/export?format=csv`} className={flatButtonClass}>
        Xuất Excel (CSV)
      </Button>
      <Button as="a" href={`/api/quarters/${id}/export?format=pdf`} className={flatButtonClass}>
        Xuất PDF
      </Button>
      {quarter.status === 'PLANNING' && (
        <>
          <Button isLoading={saving} onPress={activate} className={primaryButtonClass}>{LABELS.activate}</Button>
          <Button isDisabled={saving} onPress={remove} className={`${flatButtonClass} bg-danger-soft! text-danger!`}>
            {LABELS.deleteQuarter}
          </Button>
        </>
      )}
      {quarter.status === 'ACTIVE' && (
        <Button isLoading={saving} onPress={() => settle('SETTLE')} className={primaryButtonClass}>
          {LABELS.settleQuarter}
        </Button>
      )}
      {quarter.status === 'SETTLED' && (
        <>
          <Button isDisabled={saving} onPress={() => settle('CLOSE')} className={`${flatButtonClass} bg-success-soft! text-success!`}>
            {LABELS.closeQuarter}
          </Button>
          <Button isDisabled={saving} onPress={() => settle('REOPEN')} className={`${flatButtonClass} bg-warning-soft! text-warning!`}>
            {LABELS.reopen}
          </Button>
        </>
      )}
    </>
  ) : undefined;

  return (
    <div className="min-h-dvh">
      <Navbar user={data?.user ?? null} />

      <main className={mainClass}>
        {!data && !error && <QuarterDetailSkeleton />}
        {(data || error) && <BackButton href="/quarters" />}
        {error && <Alert tone="danger">{error}</Alert>}
        {data && quarter && (
          <>
            <PageHeader
              title={<span className="[overflow-wrap:anywhere]">{quarter.name}</span>}
              badge={<StatusBadge tone={QUARTER_STATUS[quarter.status].tone}>{QUARTER_STATUS[quarter.status].label}</StatusBadge>}
              description={<span className="tabular-nums">{formatRange(quarter.startDate, quarter.endDate)}</span>}
              actions={actions}
            />
            <MetricStrip>
              <Metric label={LABELS.sessionTotal} value={data.detail.sessionsSummary.total - (data.detail.sessionsSummary.byStatus.CANCELLED ?? 0)} />
              <Metric label={LABELS.members} value={data.detail.members.filter((member) => member.isActive).length} />
              <Metric label={LABELS.plannedCourtCost} value={formatMoney(data.detail.courtCost.planned)} />
              <Metric label={LABELS.courtRentPaid} value={formatMoney(data.detail.courtCost.rentRecorded)} />
            </MetricStrip>
            <div className={quarterScheduleClass}>
              <SchedulePanel
                quarterId={id}
                schedules={data.detail.schedules}
                canEdit={canEdit}
                confirm={confirm}
                reload={load}
              />
              <DaysOffPanel
                quarter={quarter}
                config={data.detail.config}
                daysOff={data.detail.daysOff}
                canEdit={canEdit}
                reload={load}
              />
            </div>
            {canManage && <CourtRentPanel quarterId={id} canManage={canEdit} confirm={confirm} onChange={load} />}
            {canManage && <QuarterMembersPanel user={data.user!} quarterId={id} canEdit={canEdit} onChange={load} />}
            <ConfigPanel quarter={quarter} config={data.detail.config} canEdit={canEdit} />
          </>
        )}
      </main>
    </div>
  );
}
