import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Button, Chip, Card } from '@heroui/react';
import { Navbar } from '@/components/Navbar';
import { Reveal, StaggerContainer, StaggerItem, InteractiveCard } from '@/components/motion';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { formatMoney, formatMoneyShort, calculateSessionFinances, getNextSession } from '@/lib/calculations';
import { paymentOutstanding } from '@/lib/finance-service';
import { Session, Quarter, ShuttlecockBatch, Payment, TreasuryEntry } from '@/lib/types';
import { Calendar, Users, Wallet, Package, ArrowRight, UserCheck, AlertTriangle, CheckCircle2, Plus } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const db = await getDb();

  // 1. Quý hiện tại
  const quarter = (await db.collection<Quarter>('quarters').findOne({ status: 'ACTIVE' }))
    || (await db.collection<Quarter>('quarters').findOne({ status: { $in: ['ACTIVE', 'SETTLED'] } }, { sort: { createdAt: -1 } }))
    || (await db.collection<Quarter>('quarters').findOne({}, { sort: { createdAt: -1 } }));
  const quarterId = quarter?.id;

  // 2. Buổi đánh gần nhất / tiếp theo
  const sessions = quarterId
    ? await db
        .collection<Session>('sessions')
        .find({ quarterId })
        .sort({ sessionDate: -1, startTime: -1 })
        .toArray()
    : await db
        .collection<Session>('sessions')
        .find({})
        .sort({ sessionDate: -1, startTime: -1 })
        .toArray();

  const nextSession = getNextSession(sessions);
  const nextSessionCalc = nextSession ? calculateSessionFinances(nextSession) : null;

  // 4. Tồn kho cầu
  const batches = await db.collection<ShuttlecockBatch>('shuttle_batches').find({}).toArray();
  const totalRemainingBalls = batches.reduce((sum, b) => sum + (b.remainingBalls || 0), 0);

  // 5. Thống kê quỹ & nợ
  const [entries, payments] = quarterId
    ? await Promise.all([
        db.collection<TreasuryEntry>('treasury').find({ quarterId, status: 'POSTED' }).toArray(),
        db.collection<Payment>('payments').find({ quarterId, status: { $nin: ['CANCELLED', 'REFUNDED'] } }).toArray(),
      ])
    : [[], []];
  const totalMemberPaid = entries.filter((entry) => entry.direction === 'IN').reduce((sum, entry) => sum + entry.amount, 0);
  const totalGuestRevenue = entries.filter((entry) => entry.type === 'GUEST_PAYMENT').reduce((sum, entry) => sum + entry.amount, 0);
  const totalSessionsExpense = entries.filter((entry) => entry.direction === 'OUT').reduce((sum, entry) => sum + entry.amount, 0);
  const totalAdvancedByMembers = payments.filter((payment) => payment.direction === 'PAYABLE')
    .reduce((sum, payment) => sum + paymentOutstanding(payment), 0);
  const currentFundBalance = (quarter?.startingBalance || 0) + totalMemberPaid - totalSessionsExpense;

  const attendingList = nextSession?.participants.filter((p) => p.attendanceStatus === 'ATTENDING') || [];
  const absentValidList = nextSession?.participants.filter((p) => p.attendanceStatus === 'ABSENT_VALID') || [];
  const absentLateList = nextSession?.participants.filter((p) => p.attendanceStatus === 'ABSENT_LATE') || [];

  const isAdmin = true;

  return (
    <div className="club-page club-overview min-h-screen pb-24 sm:pb-12 bg-[#FBF9F5]">
      <Navbar user={user} />

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Welcome Header */}
        <Reveal className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-[#1A1D20] tracking-tight">
                Chào {user?.name || 'bạn'}! 🏸
              </h1>
              <Chip size="sm" variant="flat" className="bg-[#EFEAE0] text-[#24282D] font-bold text-[10px]">
                {quarter?.name || 'Chưa có quý hoạt động'}
              </Chip>
            </div>
            <p className="text-xs sm:text-sm text-[#7E868F] mt-1">
              Quản lý đội nhóm, điểm danh, tồn kho cầu & quyết toán VietQR 1-chạm
            </p>
          </div>

          {isAdmin && (
            <Link href="/sessions/create">
              <Button
                color="primary"
                variant="solid"
                size="md"
                startContent={<Plus size={16} />}
                className="font-bold rounded-xl shadow-xs bg-[#24282D] text-[#FBF9F5] hover:bg-[#353A42] shrink-0"
              >
                Tạo buổi đánh mới
              </Button>
            </Link>
          )}
        </Reveal>

        {/* 4 Cards Thống Kê Chính với Motion Stagger */}
        <StaggerContainer className="club-stat-grid grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* Card Quỹ chung */}
          <StaggerItem>
            <InteractiveCard className="bg-white p-4 rounded-2xl border border-[#EAE5DC] shadow-xs hover:border-[#24282D] transition">
              <div className="flex items-center justify-between text-[#8C939B] mb-2">
                <span className="text-xs font-bold text-[#6B7280]">Số dư quỹ</span>
                <div className="p-2 bg-[#F5F2EC] text-[#24282D] rounded-xl">
                  <Wallet size={16} />
                </div>
              </div>
              <div className="text-lg sm:text-xl font-black text-[#1A1D20] tracking-tight">
                {formatMoneyShort(currentFundBalance)}
              </div>
              <span className="text-[11px] text-[#8C939B] block mt-1 truncate">
                Thu {formatMoneyShort(totalMemberPaid + totalGuestRevenue)} • Chi {formatMoneyShort(totalSessionsExpense)}
              </span>
            </InteractiveCard>
          </StaggerItem>

          {/* Card Buổi tiếp theo */}
          <StaggerItem>
            <InteractiveCard className="bg-white p-4 rounded-2xl border border-[#EAE5DC] shadow-xs hover:border-[#24282D] transition">
              <div className="flex items-center justify-between text-[#8C939B] mb-2">
                <span className="text-xs font-bold text-[#6B7280]">Buổi tiếp</span>
                <div className="p-2 bg-[#F5F2EC] text-[#24282D] rounded-xl">
                  <Calendar size={16} />
                </div>
              </div>
              <div className="text-lg sm:text-xl font-black text-[#1A1D20] tracking-tight">
                {nextSession?.sessionCode || 'Chưa có'}
              </div>
              <span className="text-[11px] text-[#8C939B] block mt-1 truncate">
                {nextSession ? `${nextSession.sessionDate} (${nextSession.startTime})` : 'Tạo lịch mới'}
              </span>
            </InteractiveCard>
          </StaggerItem>

          {/* Card Tồn kho cầu */}
          <StaggerItem>
            <InteractiveCard className="bg-white p-4 rounded-2xl border border-[#EAE5DC] shadow-xs hover:border-[#24282D] transition">
              <div className="flex items-center justify-between text-[#8C939B] mb-2">
                <span className="text-xs font-bold text-[#6B7280]">Tồn kho cầu</span>
                <div className="p-2 bg-[#FAF4E8] text-[#9E6E2A] rounded-xl">
                  <Package size={16} />
                </div>
              </div>
              <div className="text-lg sm:text-xl font-black text-[#1A1D20] tracking-tight">
                {totalRemainingBalls} <span className="text-xs font-normal text-[#8C939B]">quả</span>
              </div>
              <div className="mt-1">
                {totalRemainingBalls < 12 ? (
                  <Chip size="sm" variant="flat" className="h-4 text-[10px] font-bold bg-[#FDF4F4] text-[#9B3D3D]">
                    ⚠️ Sắp hết
                  </Chip>
                ) : (
                  <Chip size="sm" variant="flat" className="h-4 text-[10px] font-bold bg-[#EBF2ED] text-[#2A4B3A]">
                    Đầy đủ
                  </Chip>
                )}
              </div>
            </InteractiveCard>
          </StaggerItem>

          {/* Card Nhóm nợ người ứng */}
          <StaggerItem>
            <InteractiveCard className="bg-white p-4 rounded-2xl border border-[#EAE5DC] shadow-xs hover:border-[#24282D] transition">
              <div className="flex items-center justify-between text-[#8C939B] mb-2">
                <span className="text-xs font-bold text-[#6B7280]">Nợ người ứng</span>
                <div className="p-2 bg-[#F5F2EC] text-[#546577] rounded-xl">
                  <Users size={16} />
                </div>
              </div>
              <div className="text-lg sm:text-xl font-black text-[#1A1D20] tracking-tight">
                {formatMoneyShort(totalAdvancedByMembers)}
              </div>
              <span className="text-[11px] text-[#8C939B] block mt-1">Chờ hoàn trả từ quỹ</span>
            </InteractiveCard>
          </StaggerItem>
        </StaggerContainer>

        {/* Tiêu Điểm: Buổi đánh sắp tới / Đang mở */}
        {nextSession ? (
          <Reveal delay={0.15}>
            <Card className="club-feature-panel bg-white rounded-2xl border border-[#EAE5DC] p-5 sm:p-6 shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#EAE5DC]">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-[#24282D] text-[#FBF9F5] flex items-center justify-center font-black text-lg shadow-xs">
                    {nextSession.sessionCode}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base sm:text-lg font-black text-[#1A1D20]">
                        Buổi {nextSession.sessionCode} • {nextSession.sessionDate}
                      </h2>
                      <Chip
                        size="sm"
                        variant="flat"
                        className={`font-bold text-[10px] ${
                          nextSession.isSettled
                            ? 'bg-[#EFEAE0] text-[#5A626A]'
                            : 'bg-[#EBF2ED] text-[#2A4B3A]'
                        }`}
                      >
                        {nextSession.isSettled ? 'Đã quyết toán' : 'Đang mở'}
                      </Chip>
                    </div>
                    <p className="text-xs text-[#7E868F] mt-0.5">
                      {nextSession.venueName || 'Sân cầu lông'} • {nextSession.startTime} - {nextSession.endTime} (Mục tiêu: {nextSession.targetPlayers} người)
                    </p>
                  </div>
                </div>

                <Link href={`/sessions/${nextSession.id}`}>
                  <Button
                    color="primary"
                    variant="flat"
                    size="sm"
                    endContent={<ArrowRight size={14} />}
                    className="font-bold rounded-xl bg-[#F5F2EC] text-[#24282D] hover:bg-[#EBE5DA]"
                  >
                    Vào chi tiết buổi
                  </Button>
                </Link>
              </div>

              {/* Status Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 bg-[#FAF8F5] rounded-xl flex items-center justify-between border border-[#EAE5DC]">
                  <div>
                    <span className="text-[#8C939B] block text-[11px] font-medium">Tham gia thực tế</span>
                    <span className="font-extrabold text-[#1A1D20] text-sm">
                      {attendingList.length} người ({nextSessionCalc?.attendingMembers} cố định, {nextSessionCalc?.existingGuests} guest)
                    </span>
                  </div>
                  <UserCheck size={20} className="text-[#3D6852]" />
                </div>

                <div className="p-3.5 bg-[#FAF8F5] rounded-xl flex items-center justify-between border border-[#EAE5DC]">
                  <div>
                    <span className="text-[#8C939B] block text-[11px] font-medium">Tình trạng số lượng</span>
                    <span
                      className={`font-extrabold text-sm ${
                        (nextSessionCalc?.neededGuests || 0) > 0 ? 'text-[#9E6E2A]' : 'text-[#3D6852]'
                      }`}
                    >
                      {nextSessionCalc?.playerStatusText}
                    </span>
                  </div>
                  {(nextSessionCalc?.neededGuests || 0) > 0 ? (
                    <AlertTriangle size={20} className="text-[#9E6E2A]" />
                  ) : (
                    <CheckCircle2 size={20} className="text-[#3D6852]" />
                  )}
                </div>

                <div className="p-3.5 bg-[#FAF8F5] rounded-xl flex items-center justify-between border border-[#EAE5DC]">
                  <div>
                    <span className="text-[#8C939B] block text-[11px] font-medium">Số guest cần tuyển</span>
                    <span className="font-extrabold text-[#1A1D20] text-sm">
                      {nextSessionCalc?.neededGuests || 0} khách
                    </span>
                  </div>
                  <Users size={20} className="text-[#546577]" />
                </div>
              </div>

              {/* Attendance Badges */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs font-bold text-[#4B5259]">
                  <span>Người tham gia ({attendingList.length})</span>
                  <span className="text-[11px] text-[#8C939B] font-normal">
                    Nghỉ: {absentValidList.length} có phép, {absentLateList.length} muộn
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {attendingList.map((p) => (
                    <Chip
                      key={p.id}
                      size="sm"
                      variant="flat"
                      className={`font-bold text-xs ${
                        p.isGuest
                          ? 'bg-[#F5F2EC] text-[#5B4F3D] border border-[#DFD7C7]'
                          : 'bg-[#EBF2ED] text-[#2A4B3A] border border-[#CCE0D2]'
                      }`}
                    >
                      {p.userName} {p.isGuest && '(Guest)'}
                    </Chip>
                  ))}
                  {absentValidList.map((p) => (
                    <Chip key={p.id} size="sm" variant="flat" className="font-semibold text-xs bg-[#F2F4F7] text-[#3B4654] border border-[#D5DCE4]">
                      {p.userName} (Nghỉ -6h)
                    </Chip>
                  ))}
                  {absentLateList.map((p) => (
                    <Chip key={p.id} size="sm" variant="flat" className="font-semibold text-xs bg-[#FDF2F2] text-[#7E2828] border border-[#F6D3D3]">
                      {p.userName} (Nghỉ muộn)
                    </Chip>
                  ))}
                </div>
              </div>
            </Card>
          </Reveal>
        ) : (
          <Reveal delay={0.15}>
            <Card className="club-feature-panel bg-white rounded-2xl border border-dashed border-[#DDD7CC] p-6 text-center space-y-3 shadow-none">
              <div className="w-12 h-12 rounded-xl bg-[#F5F2EC] text-[#24282D] flex items-center justify-center mx-auto">
                <Calendar size={24} />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#1A1D20]">Chưa có buổi đánh nào sắp tới</h2>
                <p className="text-xs text-[#7E868F] max-w-md mx-auto">
                  {isAdmin
                    ? 'Bạn có thể tạo buổi đánh mới ngay để các thành viên trong nhóm điểm danh và đăng ký giao lưu.'
                    : 'Ban quản trị chưa lên lịch buổi đánh tiếp theo. Bạn vui lòng quay lại sau!'}
                </p>
              </div>
              {isAdmin && (
                <div className="pt-1">
                  <Link href="/sessions/create">
                    <Button
                      color="primary"
                      variant="solid"
                      size="sm"
                      startContent={<Plus size={15} />}
                      className="font-bold rounded-xl shadow-xs bg-[#24282D] text-[#FBF9F5]"
                    >
                      Tạo buổi đánh đầu tiên
                    </Button>
                  </Link>
                </div>
              )}
            </Card>
          </Reveal>
        )}

        {/* Danh sách các buổi đánh gần đây */}
        <Reveal delay={0.2} className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-[#1A1D20] text-base">Danh sách buổi đánh ({sessions.length})</h3>
            <Link href="/sessions">
              <Button variant="light" size="sm" className="font-bold text-xs text-[#24282D]">
                Xem tất cả
              </Button>
            </Link>
          </div>

          <div className="space-y-2.5">
            {sessions.length === 0 ? (
              <div className="p-8 bg-white rounded-xl border border-dashed border-[#DDD7CC] text-center space-y-2">
                <p className="text-xs text-[#7E868F]">Chưa có lịch sử buổi đánh nào được ghi nhận.</p>
                {isAdmin && (
                  <Link href="/sessions/create" className="inline-block text-xs font-bold text-[#24282D] hover:underline">
                    + Bấm vào đây để tạo buổi đánh mới
                  </Link>
                )}
              </div>
            ) : (
              sessions.slice(0, 5).map((s) => (
                <InteractiveCard key={s.id}>
                  <Link
                    href={`/sessions/${s.id}`}
                    className="block bg-white p-4 rounded-xl border border-[#EAE5DC] hover:border-[#24282D] transition shadow-xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-[#F5F2EC] flex items-center justify-center font-black text-[#24282D] text-sm border border-[#E8E2D6]">
                          {s.sessionCode}
                        </div>
                        <div>
                          <div className="font-extrabold text-[#1A1D20] text-sm flex items-center gap-2">
                            <span>Buổi {s.sessionCode} • {s.sessionDate}</span>
                            <Chip
                              size="sm"
                              variant="flat"
                              className={`h-4 text-[10px] font-bold ${
                                s.isSettled
                                  ? 'bg-[#EFEAE0] text-[#5A626A]'
                                  : 'bg-[#EBF2ED] text-[#2A4B3A]'
                              }`}
                            >
                              {s.isSettled ? 'Đã quyết toán' : 'Chưa quyết toán'}
                            </Chip>
                          </div>
                          <div className="text-xs text-[#7E868F] mt-0.5">
                            {s.startTime} - {s.endTime} • {s.venueName || 'Sân cầu lông'}
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="font-black text-[#1A1D20] text-sm block">
                          {formatMoney(s.totalExpense)}
                        </span>
                        <span className="text-[11px] text-[#7E868F] font-medium">
                          {s.participants?.filter((p) => p.attendanceStatus === 'ATTENDING').length || 0} người chơi
                        </span>
                      </div>
                    </div>
                  </Link>
                </InteractiveCard>
              ))
            )}
          </div>
        </Reveal>
      </main>
    </div>
  );
}
