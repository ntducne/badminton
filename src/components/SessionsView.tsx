'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { Button, Card, CardBody, Chip, Input } from '@heroui/react';
import { Navbar } from '@/components/Navbar';
import {
  Reveal,
  StaggerContainer,
  StaggerItem,
  MorphFilterTabs,
  MorphTabItem,
  MorphCard,
} from '@/components/motion';
import { formatMoney } from '@/lib/calculations';
import { Session } from '@/lib/types';
import { AuthSessionUser } from '@/lib/auth';
import { Plus, ChevronRight, Calendar, Search } from 'lucide-react';

interface SessionsViewProps {
  initialSessions: Session[];
  user: AuthSessionUser;
}

type FilterStatus = 'ALL' | 'OPEN' | 'SETTLED';

export function SessionsView({ initialSessions, user }: SessionsViewProps) {
  const [sessions] = useState<Session[]>(initialSessions);
  const [filter, setFilter] = useState<FilterStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const filterTabs: MorphTabItem<FilterStatus>[] = useMemo(() => {
    const openCount = sessions.filter((s) => !s.isSettled).length;
    const settledCount = sessions.filter((s) => s.isSettled).length;
    return [
      { id: 'ALL', label: 'Tất cả', count: sessions.length },
      { id: 'OPEN', label: 'Đang mở', count: openCount },
      { id: 'SETTLED', label: 'Đã quyết toán', count: settledCount },
    ];
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (filter === 'OPEN' && s.isSettled) return false;
      if (filter === 'SETTLED' && !s.isSettled) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchCode = s.sessionCode?.toLowerCase().includes(q);
        const matchDate = s.sessionDate?.toLowerCase().includes(q);
        const matchVenue = s.venueName?.toLowerCase().includes(q);
        return matchCode || matchDate || matchVenue;
      }
      return true;
    });
  }, [sessions, filter, searchQuery]);

  const isAdmin = true;

  return (
    <div className="club-page club-sessions min-h-screen pb-20 sm:pb-8 bg-[#FBF9F5]">
      <Navbar user={user} />

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-5">
        {/* Header with Title & Action */}
        <Reveal className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-[#1A1D20] tracking-tight">
                Danh Sách Buổi Đánh
              </h1>
              <Chip size="sm" variant="flat" className="bg-[#EFEAE0] text-[#24282D] font-bold text-[10px]">
                {sessions.length} buổi
              </Chip>
            </div>
            <p className="text-xs sm:text-sm text-[#7E868F] mt-1">
              Quản lý lịch sân, điểm danh người chơi và quyết toán chi phí
            </p>
          </div>

          {isAdmin && (
            <Button
              as={Link}
              href="/sessions/create"
              color="primary"
              variant="solid"
              size="md"
              startContent={<Plus size={16} />}
              className="font-bold rounded-xl shadow-xs bg-[#24282D] text-[#FBF9F5] hover:bg-[#353A42] shrink-0"
            >
              Tạo buổi mới
            </Button>
          )}
        </Reveal>

        {/* Filter Controls & Search with Morph Tabs */}
        <Reveal delay={0.05} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <MorphFilterTabs<FilterStatus>
            tabs={filterTabs}
            activeTab={filter}
            onTabChange={setFilter}
            layoutId="sessions-filter-pill"
          />

          <Input
            size="sm"
            placeholder="Tìm theo mã, ngày, sân..."
            value={searchQuery}
            onValueChange={setSearchQuery}
            isClearable
            variant="bordered"
            radius="lg"
            startContent={<Search size={14} className="text-[#8C939B]" />}
            className="w-full sm:w-64"
            classNames={{
              inputWrapper: 'bg-white border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
            }}
          />
        </Reveal>

        {/* Sessions List */}
        <div className="space-y-3">
          {filteredSessions.length === 0 ? (
            <Card className="bg-white rounded-2xl border border-dashed border-[#DDD7CC] p-10 text-center shadow-none">
              <CardBody className="space-y-3 items-center">
                <div className="w-12 h-12 bg-[#F5F2EC] text-[#24282D] rounded-xl flex items-center justify-center">
                  <Calendar size={24} />
                </div>
                <div className="space-y-1">
                  <h3 className="font-bold text-[#1A1D20] text-sm">
                    {searchQuery ? 'Không tìm thấy buổi đánh phù hợp' : 'Chưa có buổi đánh nào trong mục này'}
                  </h3>
                  <p className="text-xs text-[#7E868F] max-w-sm mx-auto">
                    {searchQuery
                      ? 'Thử tìm kiếm với từ khóa khác hoặc xóa bộ lọc.'
                      : 'Tất cả các buổi đánh, lịch điểm danh và quyết toán theo từng ngày sẽ được lưu trữ tại đây.'}
                  </p>
                </div>
                {isAdmin && !searchQuery && (
                  <Button
                    as={Link}
                    href="/sessions/create"
                    color="primary"
                    size="sm"
                    startContent={<Plus size={15} />}
                    className="font-bold rounded-xl shadow-xs bg-[#24282D] text-[#FBF9F5] mt-2"
                  >
                    Tạo buổi đánh đầu tiên
                  </Button>
                )}
              </CardBody>
            </Card>
          ) : (
            <StaggerContainer className="space-y-2.5">
              {filteredSessions.map((s) => (
                <StaggerItem key={s.id}>
                  <MorphCard
                    layoutId={`session-card-${s.id}`}
                    className="bg-white rounded-xl border border-[#EAE5DC] hover:border-[#24282D] transition-colors duration-150 shadow-xs overflow-hidden"
                  >
                    <Link href={`/sessions/${s.id}`} className="block p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3.5">
                          <div className="w-11 h-11 rounded-xl bg-[#F5F2EC] text-[#24282D] flex items-center justify-center font-bold text-sm border border-[#E8E2D6] shadow-xs">
                            {s.sessionCode}
                          </div>
                          <div>
                            <div className="font-bold text-[#1A1D20] text-sm flex items-center gap-2">
                              <span>Buổi {s.sessionCode} • {s.sessionDate}</span>
                              <Chip
                                size="sm"
                                variant="flat"
                                className={`text-[10px] h-5 font-bold ${
                                  s.isSettled
                                    ? 'bg-[#EFEAE0] text-[#5A626A]'
                                    : 'bg-[#EBF2ED] text-[#2A4B3A]'
                                }`}
                              >
                                {s.isSettled ? 'Đã quyết toán' : 'Đang mở'}
                              </Chip>
                            </div>
                            <div className="text-xs text-[#7E868F] mt-0.5">
                              {s.startTime} - {s.endTime} • {s.venueName || 'Sân cầu lông'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <span className="font-bold text-[#1A1D20] text-sm block">
                              {formatMoney(s.totalExpense)}
                            </span>
                            <span className="text-[11px] text-[#7E868F]">
                              {s.participants?.filter((p) => p.attendanceStatus === 'ATTENDING').length || 0} người chơi
                            </span>
                          </div>
                          <ChevronRight size={18} className="text-[#8C939B]" />
                        </div>
                      </div>
                    </Link>
                  </MorphCard>
                </StaggerItem>
              ))}
            </StaggerContainer>
          )}
        </div>
      </main>
    </div>
  );
}
