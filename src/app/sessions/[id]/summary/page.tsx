'use client';

import React, { use, useCallback, useEffect, useState } from 'react';
import { addToast, Button } from '@heroui/react';
import { CheckCircle2 } from 'lucide-react';
import { BackButton } from '@/components/BackButton';
import { useConfirm } from '@/components/confirm';
import { GenderRadio } from '@/components/GenderRadio';
import { Navbar } from '@/components/Navbar';
import { SummaryOnBehalf } from '@/components/sessions/SummaryOnBehalf';
import { SummaryOverview, type SharedQr } from '@/components/sessions/SummaryOverview';
import { SummaryPayments } from '@/components/sessions/SummaryPayments';
import type { Summary } from '@/components/sessions/summary-format';
import { SessionSummarySkeleton } from '@/components/skeletons';
import { iconSize, mainClass, primaryButtonClass } from '@/components/styles';
import { Alert, PageHeader, Panel } from '@/components/ui';
import { useSettleSession } from '@/components/useSettleSession';
import type { AuthSessionUser } from '@/lib/auth';
import { getErrorMessage } from '@/lib/errors';
import { LABELS } from '@/lib/labels';
import { isManager } from '@/lib/policy';
import type { Gender } from '@/lib/types';

const dayMonth = (date: string) => {
  const [, month, day] = date.split('-').map(Number);
  return `${day}/${month}`;
};

export default function SessionSummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthSessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sharedQr, setSharedQr] = useState<SharedQr>({ url: '', account: '', error: '' });
  const [genders, setGenders] = useState<Record<string, Gender>>({});
  const [savingGenders, setSavingGenders] = useState(false);
  const confirm = useConfirm();
  const isAdmin = currentUser ? isManager(currentUser) : false;

  const loadData = useCallback(async () => {
    try {
      const [summaryRes, userRes] = await Promise.all([
        fetch(`/api/sessions/${id}/summary`),
        fetch('/api/auth/me'),
      ]);
      const summaryData = await summaryRes.json();
      if (!summaryRes.ok) throw new Error(summaryData.error || 'Lỗi tải buổi đánh');
      const userData = await userRes.json();
      setCurrentUser(userData.user || null);
      setSummary(summaryData);
      setError('');
    } catch (reason: unknown) {
      setError(getErrorMessage(reason, 'Không thể tải buổi đánh'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadData(), 0);
    return () => window.clearTimeout(timeout);
  }, [loadData]);

  useEffect(() => {
    let active = true;
    fetch('/api/vietqr')
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Không thể tạo VietQR');
        if (active) setSharedQr({ url: data.vietQrUrl, account: `${data.accountName} · ${data.accountNo}`, error: '' });
      })
      .catch((reason: unknown) => {
        if (active) setSharedQr({ url: '', account: '', error: getErrorMessage(reason, 'Không thể tạo VietQR') });
      });
    return () => { active = false; };
  }, []);

  const settle = useSettleSession(id, confirm, loadData);

  const handleSaveGenders = async () => {
    setSavingGenders(true);
    try {
      const response = await fetch(`/api/sessions/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          genders: Object.entries(genders).map(([participantId, gender]) => ({ participantId, gender })),
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setGenders({});
      await loadData();
    } catch (reason: unknown) {
      addToast({ title: getErrorMessage(reason), color: 'danger' });
    } finally {
      setSavingGenders(false);
    }
  };

  const renderContent = (data: Summary) => {
    const { session, shuttles, pricing, counts, onBehalf, missingGender } = data;
    const unpaid = data.groups.filter((group) => group.status !== 'PAID');
    const paid = data.groups.filter((group) => group.status === 'PAID');
    const canCollect = isAdmin && !data.isPreview;

    return (
      <>
        <PageHeader
          title={
            <span className="tabular-nums">
              {LABELS.sessionTitle(session.sessionCode.replace(/^\D+/, ''), dayMonth(session.sessionDate))}
            </span>
          }
          description={
            <span className="tabular-nums">
              {session.venueName || 'Sân cầu lông'} • {session.startTime} - {session.endTime}
            </span>
          }
          actions={isAdmin && data.isPreview && session.status !== 'CANCELLED' && (
            <Button
              startContent={<CheckCircle2 size={iconSize} />}
              onPress={() => settle('SETTLE')}
              className={primaryButtonClass}
            >
              Quyết toán buổi
            </Button>
          )}
        />
        <SummaryOverview counts={counts} pricing={pricing} shuttles={shuttles} qr={sharedQr} />
        {isAdmin && data.isPreview && missingGender.length > 0 && (
          <Panel title={LABELS.gender}>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {missingGender.map((person) => (
                <GenderRadio
                  key={person.participantId}
                  className="min-w-0 [overflow-wrap:anywhere]"
                  label={person.userName}
                  value={genders[person.participantId] ?? ''}
                  onChange={(gender) => setGenders((previous) => ({ ...previous, [person.participantId]: gender }))}
                />
              ))}
            </div>
            <div className="mt-3 flex justify-end">
              <Button
                isLoading={savingGenders}
                isDisabled={Object.keys(genders).length === 0}
                onPress={handleSaveGenders}
                className={`${primaryButtonClass} w-full sm:w-auto`}
              >
                Lưu thay đổi
              </Button>
            </div>
          </Panel>
        )}
        <SummaryPayments id={id} groups={unpaid} canCollect={canCollect} />
        <SummaryPayments id={id} groups={paid} canCollect={canCollect} paid />
        <SummaryOnBehalf onBehalf={onBehalf} />
      </>
    );
  };

  return (
    <div className="min-h-dvh">
      <Navbar user={currentUser} />
      <main className={mainClass}>
        <BackButton href={`/sessions/${id}`}>Vào chi tiết buổi</BackButton>
        {loading && <SessionSummarySkeleton />}
        {error && <Alert tone="danger">{error}</Alert>}
        {!loading && summary && renderContent(summary)}
      </main>
    </div>
  );
}
