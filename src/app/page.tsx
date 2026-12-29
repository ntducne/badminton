import React from 'react';
import { redirect } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { LinkButton } from '@/components/LinkButton';
import { SessionList } from '@/components/SessionList';
import { PageHeader, Metric, MetricStrip, Panel, StatusBadge, EmptyState } from '@/components/ui';
import { flatButtonClass, homeFeatureClass, iconSize, mainClass, primaryButtonClass, quietButtonClass } from '@/components/styles';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { sanitizeSessionForUser } from '@/lib/data-access';
import { ledgerTotals } from '@/lib/ledger-filters';
import { SESSION_LIST_SORT, upcomingAt } from '@/lib/list-filters';
import { isManager } from '@/lib/policy';
import { withPrepaidDefaults } from '@/lib/prepaid';
import { openingBalance } from '@/lib/quarter-maths';
import { todayInVietnam } from '@/lib/schedule-dates';
import { formatMoneyShort, calculateSessionFinances, getNextSession } from '@/lib/calculations';
import { paymentOutstanding } from '@/lib/finance-service';
import { Session, Quarter, ShuttlecockBatch, Payment, TreasuryEntry } from '@/lib/types';
import { Calendar, Users, Wallet, Package, ArrowRight, AlertTriangle, CheckCircle2, Plus } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const db = await getDb();

  // 1. Quý hiện tại
  const quarter = (await db.collection<Quarter>('quarters').findOne({ status: 'ACTIVE' }))
    || (await db.collection<Quarter>('quarters').findOne({ status: { $in: ['ACTIVE', 'SETTLED', 'PLANNING'] } }, { sort: { createdAt: -1 } }))
    || (await db.collection<Quarter>('quarters').findOne({}, { sort: { createdAt: -1 } }));
  const quarterId = quarter?.id;

  // 2. Buổi đánh gần nhất / tiếp theo
  const rawSessions = await db
    .collection<Session>('sessions')
    .aggregate<Session>([
      { $match: quarterId ? { quarterId } : {} },
      { $addFields: upcomingAt(todayInVietnam()) },
      { $sort: { ...SESSION_LIST_SORT, _id: 1 } },
      { $unset: ['_id', 'upcomingAt'] },
    ])
    .toArray();

  const sessions = rawSessions.map((session) => sanitizeSessionForUser(session, user));
  const upcoming = getNextSession(rawSessions);
  const nextSession = upcoming ? sanitizeSessionForUser(upcoming, user) : null;
  const nextSessionCalc = upcoming ? calculateSessionFinances(await withPrepaidDefaults(db, upcoming)) : null;

  // 4. Tồn kho cầu
  const batches = await db.collection<ShuttlecockBatch>('shuttle_batches')
    .find({ cancelledAt: { $exists: false } }).toArray();
  const totalRemainingBalls = batches.reduce((sum, b) => sum + (b.remainingBalls || 0), 0);

  // 5. Thống kê quỹ & nợ
  const [entries, payments, quarters, ledger] = quarterId
    ? await Promise.all([
        db.collection<TreasuryEntry>('treasury').find({ quarterId, status: 'POSTED' }).toArray(),
        db.collection<Payment>('payments').find({ quarterId, status: { $nin: ['CANCELLED', 'REFUNDED'] } }).toArray(),
        db.collection<Quarter>('quarters').find({}).toArray(),
        db.collection<TreasuryEntry>('treasury').find({ status: 'POSTED' }).toArray(),
      ])
    : [[], [], [], []];
  const { totalIncome, totalExpense: totalSessionsExpense } = ledgerTotals(entries);
  const totalAdvancedByMembers = payments.filter((payment) => payment.direction === 'PAYABLE')
    .reduce((sum, payment) => sum + paymentOutstanding(payment), 0);
  const currentFundBalance = quarterId
    ? openingBalance(quarters, ledger, quarterId) + totalIncome - totalSessionsExpense
    : 0;

  const attendingList = nextSession?.participants.filter((p) => p.attendanceStatus === 'ATTENDING') || [];
  const absentValidList = nextSession?.participants.filter((p) => p.attendanceStatus === 'ABSENT_VALID') || [];
  const absentLateList = nextSession?.participants.filter((p) => p.attendanceStatus === 'ABSENT_LATE') || [];

  const isAdmin = isManager(user);

  return (
    <div className="min-h-dvh">
      <Navbar user={user} />

      <main className={mainClass}>
        <PageHeader
          title={`Chào ${user?.name || 'bạn'}!`}
          badge={<StatusBadge tone="neutral">{quarter?.name || 'Chưa có quý hoạt động'}</StatusBadge>}
          description="Quản lý đội nhóm, điểm danh, tồn kho cầu & quyết toán VietQR 1-chạm"
          actions={isAdmin ? (
            <LinkButton href="/sessions/create" className={flatButtonClass}>
              <Plus size={iconSize} />
              <span>Tạo buổi đánh mới</span>
            </LinkButton>
          ) : undefined}
        />

        {nextSession ? (
          <Panel flush>
            <div className={homeFeatureClass}>
              <div className="flex min-w-0 flex-col items-start gap-2.5 p-3.5 sm:p-4">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold leading-tight tracking-tight tabular-nums lg:text-xl">
                    Buổi {nextSession.sessionCode} • {nextSession.sessionDate}
                  </h2>
                  <StatusBadge tone={nextSession.isSettled ? 'neutral' : 'accent'}>
                    {nextSession.isSettled ? 'Đã quyết toán' : 'Đang mở'}
                  </StatusBadge>
                </div>
                <p className="min-w-0 text-sm leading-snug text-muted tabular-nums [overflow-wrap:anywhere]">
                  {nextSession.venueName || 'Sân cầu lông'} • {nextSession.startTime} - {nextSession.endTime} (Mục tiêu: {nextSession.targetPlayers} người)
                </p>
                <LinkButton href={`/sessions/${nextSession.id}`} className={primaryButtonClass}>
                  <span>Vào chi tiết buổi</span>
                  <ArrowRight size={iconSize} />
                </LinkButton>
              </div>

              <dl className="grid min-w-0 content-start grid-cols-2 gap-x-4 gap-y-2.5 p-3.5 sm:p-4 lg:border-l lg:border-line">
                <div className="col-span-2 min-w-0">
                  <dt className="text-xs font-medium text-muted">Tình trạng số lượng</dt>
                  <dd className={`mt-0.5 flex items-center gap-1.5 text-sm font-semibold ${(nextSessionCalc?.neededGuests || 0) > 0 ? 'text-warning' : 'text-success'}`}>
                    {(nextSessionCalc?.neededGuests || 0) > 0 ? (
                      <AlertTriangle size={iconSize} className="shrink-0" />
                    ) : (
                      <CheckCircle2 size={iconSize} className="shrink-0" />
                    )}
                    {nextSessionCalc?.playerStatusText}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-muted">Tham gia thực tế</dt>
                  <dd className="mt-0.5 text-sm font-semibold leading-snug tabular-nums">
                    {attendingList.length} người ({nextSessionCalc?.attendingMembers} cố định, {nextSessionCalc?.existingGuests} guest)
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-muted">Số guest cần tuyển</dt>
                  <dd className="mt-0.5 text-sm font-semibold leading-snug tabular-nums">{nextSessionCalc?.neededGuests || 0} khách</dd>
                </div>
              </dl>
            </div>

            <div className="space-y-2 border-t border-line p-3.5 sm:p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h3 className="text-sm font-semibold">Người tham gia ({attendingList.length})</h3>
                <span className="text-xs text-muted tabular-nums">
                  Nghỉ: {absentValidList.length} có phép, {absentLateList.length} muộn
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {attendingList.map((p) => (
                  <StatusBadge key={p.id} tone={p.isGuest ? 'warning' : 'success'}>
                    {p.userName} {p.isGuest && '(Guest)'}
                  </StatusBadge>
                ))}
                {absentValidList.map((p) => (
                  <StatusBadge key={p.id} tone="neutral">
                    {p.userName} (Nghỉ -6h)
                  </StatusBadge>
                ))}
                {absentLateList.map((p) => (
                  <StatusBadge key={p.id} tone="danger">
                    {p.userName} (Nghỉ muộn)
                  </StatusBadge>
                ))}
              </div>
            </div>
          </Panel>
        ) : (
          <EmptyState
            icon={<Calendar size={iconSize} />}
            action={isAdmin ? (
              <LinkButton href="/sessions/create" className={primaryButtonClass}>
                <Plus size={iconSize} />
                <span>Tạo buổi đánh đầu tiên</span>
              </LinkButton>
            ) : undefined}
          >
            <h2 className="text-base font-semibold text-ink">Chưa có buổi đánh nào sắp tới</h2>
            <p>
              {isAdmin
                ? 'Bạn có thể tạo buổi đánh mới ngay để các thành viên trong nhóm điểm danh và đăng ký giao lưu.'
                : 'Ban quản trị chưa lên lịch buổi đánh tiếp theo. Bạn vui lòng quay lại sau!'}
            </p>
          </EmptyState>
        )}

        <MetricStrip>
          <Metric
            label="Tồn kho cầu"
            value={<>{totalRemainingBalls} <span className="text-xs font-normal text-muted">quả</span></>}
            icon={<Package size={iconSize} />}
            hint={totalRemainingBalls < 12 ? (
              <StatusBadge tone="danger" icon={<AlertTriangle size={14} />}>Sắp hết</StatusBadge>
            ) : (
              <StatusBadge tone="success">Đầy đủ</StatusBadge>
            )}
          />
          <Metric
            label="Số dư quỹ"
            value={formatMoneyShort(currentFundBalance)}
            icon={<Wallet size={iconSize} />}
            hint={<>Thu {formatMoneyShort(totalIncome)} • Chi {formatMoneyShort(totalSessionsExpense)}</>}
          />
          <Metric
            label="Nợ người ứng"
            value={formatMoneyShort(totalAdvancedByMembers)}
            icon={<Users size={iconSize} />}
            hint="Chờ hoàn trả từ quỹ"
          />
          <Metric
            label="Buổi tiếp"
            value={nextSession?.sessionCode || 'Chưa có'}
            icon={<Calendar size={iconSize} />}
            hint={nextSession ? `${nextSession.sessionDate} (${nextSession.startTime})` : 'Tạo lịch mới'}
          />
        </MetricStrip>

        <Panel
          flush
          title={`Danh sách buổi đánh (${sessions.length})`}
          actions={
            <LinkButton href="/sessions" className={`${quietButtonClass} text-accent!`}>
              Xem tất cả
            </LinkButton>
          }
        >
          {sessions.length > 0 ? (
            <SessionList embedded label="Danh sách buổi đánh" sessions={sessions.slice(0, 5)} />
          ) : (
            <div className="space-y-1 px-3.5 py-4 text-center">
              <p className="text-sm text-muted">Chưa có lịch sử buổi đánh nào được ghi nhận.</p>
              {isAdmin && (
                <LinkButton href="/sessions/create" className={`${quietButtonClass} h-auto whitespace-normal text-accent!`}>
                  + Bấm vào đây để tạo buổi đánh mới
                </LinkButton>
              )}
            </div>
          )}
        </Panel>
      </main>
    </div>
  );
}
