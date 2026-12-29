'use client';

import React, { useState, useEffect, use, useCallback } from 'react';
import { Button, Tabs, Tab, addToast } from '@heroui/react';
import { AlertCircle, Calculator, CheckCircle2, DollarSign, Lock, ReceiptText, Unlock, Users } from 'lucide-react';
import { BackButton } from '@/components/BackButton';
import { useConfirm } from '@/components/confirm';
import { LinkButton } from '@/components/LinkButton';
import { Navbar } from '@/components/Navbar';
import { AttendancePanel, AttendanceStatus } from '@/components/sessions/AttendancePanel';
import { ExpensesPanel } from '@/components/sessions/ExpensesPanel';
import { emptyGuest, GuestPanel } from '@/components/sessions/GuestPanel';
import { attendanceGridClass, sessionTabClass, sessionTabListClass } from '@/components/sessions/layout';
import { SessionMetrics } from '@/components/sessions/SessionMetrics';
import { SettlementPanel } from '@/components/sessions/SettlementPanel';
import { SessionDetailSkeleton } from '@/components/skeletons';
import { flatButtonClass, iconSize, mainClass, primaryButtonClass } from '@/components/styles';
import { EmptyState, PageHeader, StatusBadge } from '@/components/ui';
import { useSettleSession } from '@/components/useSettleSession';
import type { AuthSessionUser } from '@/lib/auth';
import { getErrorMessage } from '@/lib/errors';
import { LABELS } from '@/lib/labels';
import { isManager } from '@/lib/policy';
import { isSessionMutable } from '@/lib/session-state';
import type { Session, SessionCalculation, SessionParticipant } from '@/lib/types';

export default function SessionDetailPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = use(params);
  const { tab } = use(searchParams);
  const [session, setSession] = useState<Session | null>(null);
  const [calculation, setCalculation] = useState<SessionCalculation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentUser, setCurrentUser] = useState<AuthSessionUser | null>(null);

  const [selectedTab, setSelectedTab] = useState<string>(tab === 'expenses' || tab === 'settlement' ? tab : 'attendance');

  const [guest, setGuest] = useState(emptyGuest);
  const [addingGuest, setAddingGuest] = useState(false);

  const confirm = useConfirm();

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [sessRes, userRes] = await Promise.all([
        fetch(`/api/sessions/${id}`),
        fetch('/api/auth/me'),
      ]);

      const sessData = await sessRes.json();
      if (!sessRes.ok) throw new Error(sessData.error || 'Lỗi tải buổi đánh');

      const userData = await userRes.json();
      setCurrentUser(userData.user);

      setSession(sessData.session);
      setCalculation(sessData.calculation);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Không thể tải buổi đánh'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadData(), 0);
    return () => window.clearTimeout(timeout);
  }, [loadData]);

  const handleAttendance = async (participantId: string, status: 'ATTENDING' | 'ABSENT') => {
    try {
      const res = await fetch(`/api/sessions/${id}/attendance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participantId, status }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      await loadData();
    } catch (err: unknown) {
      addToast({ title: getErrorMessage(err), color: 'danger' });
    }
  };

  const handleAddGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guest.name.trim() || !guest.gender) return;

    try {
      setAddingGuest(true);
      const res = await fetch(`/api/sessions/${id}/guests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: guest.name,
          phone: guest.phone,
          gender: guest.gender,
          paidByParticipantId: guest.payerId || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setGuest(emptyGuest);
      await loadData();
    } catch (err: unknown) {
      addToast({ title: getErrorMessage(err), color: 'danger' });
    } finally {
      setAddingGuest(false);
    }
  };

  const handleRemoveGuest = async (participantId: string) => {
    const { confirmed } = await confirm({ message: 'Bạn có chắc muốn xóa khách giao lưu này?', tone: 'danger' });
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/sessions/${id}/guests?participantId=${participantId}`, {
        method: 'DELETE',
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      await loadData();
    } catch (err: unknown) {
      addToast({ title: getErrorMessage(err), color: 'danger' });
    }
  };

  const handleSettleAction = useSettleSession(id, confirm, loadData);

  const qrHref = (participant: SessionParticipant) => (participant.paymentId
    ? `/sessions/${id}/qr?paymentId=${encodeURIComponent(participant.paymentId)}`
    : `/sessions/${id}/qr?participantId=${encodeURIComponent(participant.id)}`);

  if (loading) {
    return (
      <div className="min-h-dvh">
        <Navbar user={null} />
        <main className={mainClass}>
          <SessionDetailSkeleton tab={selectedTab} />
        </main>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="grid min-h-dvh place-items-center p-3.5">
        <EmptyState
          icon={<AlertCircle size={iconSize} className="text-danger" />}
          className="w-full max-w-sm"
          action={<LinkButton href="/" className={flatButtonClass}>Quay về trang chủ</LinkButton>}
        >
          <h2 className="text-base font-semibold text-ink">Không tìm thấy buổi đánh</h2>
          <p>{error}</p>
        </EmptyState>
      </div>
    );
  }

  const isAdmin = currentUser ? isManager(currentUser) : false;
  const isMutable = isSessionMutable(session);
  const canManage = isAdmin && isMutable;
  const userId = currentUser?.id;

  return (
    <div className="min-h-dvh">
      <Navbar user={currentUser} />
      <main className={mainClass}>
        <BackButton href="/">Trang chủ</BackButton>
        <PageHeader
          title={<span className="tabular-nums">Buổi {session.sessionCode} • {session.sessionDate}</span>}
          badge={
            <StatusBadge
              tone={session.isSettled ? 'neutral' : 'accent'}
              icon={session.isSettled ? <Lock size={iconSize} /> : <Unlock size={iconSize} />}
            >
              {session.isSettled ? 'ĐÃ QUYẾT TOÁN' : 'ĐANG MỞ ĐIỂM DANH'}
            </StatusBadge>
          }
          description={
            <span className="tabular-nums">
              {session.venueName || 'Sân cầu lông'} • {session.startTime} - {session.endTime} (Mục tiêu: {session.targetPlayers} người)
            </span>
          }
          actions={
            <>
              <LinkButton href={`/sessions/${id}/summary`} className={flatButtonClass}>
                <ReceiptText size={iconSize} />
                {LABELS.summaryTitle}
              </LinkButton>
              {isAdmin && (session.isSettled ? (
                <Button
                  startContent={<Unlock size={iconSize} />}
                  onPress={() => handleSettleAction('REOPEN')}
                  className={flatButtonClass}
                >
                  Mở lại buổi
                </Button>
              ) : (
                <Button
                  startContent={<CheckCircle2 size={iconSize} />}
                  onPress={() => handleSettleAction('SETTLE')}
                  className={primaryButtonClass}
                >
                  Quyết toán buổi
                </Button>
              ))}
            </>
          }
        />
        <Tabs
          selectedKey={selectedTab}
          onSelectionChange={(key) => setSelectedTab(String(key))}
          disableAnimation
          classNames={{
            base: 'sticky top-14 z-20 flex w-full min-w-0 bg-canvas py-1',
            tabList: sessionTabListClass,
            tab: `${sessionTabClass} data-[selected=true]:bg-surface! data-[focus-visible=true]:outline-offset-[-2px]`,
            tabContent: 'whitespace-normal text-center text-xs font-medium leading-tight text-muted group-data-[selected=true]:font-semibold group-data-[selected=true]:text-accent sm:text-sm',
            panel: 'min-w-0 space-y-4 px-0 pt-0 pb-0',
          }}
        >
          <Tab key="attendance" title={<TabTitle icon={Users}>Điểm danh & Guest</TabTitle>}>
            <AttendanceStatus calculation={calculation} />
            <div className={attendanceGridClass}>
              <AttendancePanel
                participants={session.participants}
                userId={userId}
                isAdmin={isAdmin}
                isMutable={isMutable}
                onAttendance={handleAttendance}
              />
              <GuestPanel
                session={session}
                canManage={canManage}
                guest={guest}
                adding={addingGuest}
                onChange={setGuest}
                onAdd={handleAddGuest}
                onRemove={handleRemoveGuest}
                qrHref={qrHref}
              />
            </div>
            <SessionMetrics session={session} calculation={calculation} />
          </Tab>
          <Tab key="expenses" title={<TabTitle icon={DollarSign}>Chi phí & Cầu nước</TabTitle>}>
            <ExpensesPanel session={session} calculation={calculation} canEdit={canManage} confirm={confirm} onChanged={loadData} />
            <SessionMetrics session={session} calculation={calculation} />
          </Tab>
          <Tab key="settlement" title={<TabTitle icon={Calculator}>Bảng Bill & VietQR</TabTitle>}>
            <SettlementPanel session={session} isAdmin={isAdmin} userId={userId} qrHref={qrHref} />
            <SessionMetrics session={session} calculation={calculation} />
          </Tab>
        </Tabs>
      </main>
    </div>
  );
}

function TabTitle({ icon: Icon, children }: { icon: typeof Users; children: React.ReactNode }) {
  return (
    <span className="flex items-center justify-center gap-1.5">
      <Icon size={iconSize} className="hidden shrink-0 sm:block" />
      <span>{children}</span>
    </span>
  );
}
