'use client';

import React, { useEffect, useState } from 'react';
import { Navbar } from '@/components/Navbar';
import {
  MorphFilterTabs,
  type MorphTabItem,
} from '@/components/motion';
import { SessionList } from '@/components/SessionList';
import { sessionSearchActionsClass, sessionSearchWidthClass } from '@/components/sessions/layout';
import { SessionsSkeleton, SessionsTableSkeleton } from '@/components/skeletons/sessions';
import { LinkButton } from '@/components/LinkButton';
import { SearchInput } from '@/components/SearchInput';
import { iconSize, mainClass, primaryButtonClass } from '@/components/styles';
import { PageHeader, StatusBadge, EmptyState, Alert } from '@/components/ui';
import { usePagedList } from '@/components/usePagedList';
import type { PagedSessions } from '@/lib/pagination';
import type { AuthSessionUser } from '@/lib/auth';
import { isManager } from '@/lib/policy';
import { Plus, Calendar, AlertCircle } from 'lucide-react';

interface SessionsViewProps {
  user: AuthSessionUser;
}

type FilterStatus = 'ALL' | 'OPEN' | 'SETTLED';

function sessionsQuery(status: FilterStatus, q: string): string {
  const params = new URLSearchParams();
  if (status !== 'ALL') params.set('status', status);
  if (q) params.set('q', q);
  const query = params.toString();
  return query ? `/api/sessions?${query}` : '/api/sessions';
}

export function SessionsView({ user }: SessionsViewProps) {
  const [filter, setFilter] = useState<FilterStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');

  useEffect(() => {
    const timeout = window.setTimeout(() => setAppliedQuery(searchQuery.trim()), 300);
    return () => window.clearTimeout(timeout);
  }, [searchQuery]);

  const { data, error, loading, setPage } = usePagedList<PagedSessions>(sessionsQuery(filter, appliedQuery));

  const filterTabs: MorphTabItem<FilterStatus>[] = [
    { id: 'ALL', label: 'Tất cả', count: data?.counts.ALL },
    { id: 'OPEN', label: 'Đang mở', count: data?.counts.OPEN },
    { id: 'SETTLED', label: 'Đã quyết toán', count: data?.counts.SETTLED },
  ];

  const isAdmin = isManager(user);

  if (!data && !error) {
    return (
      <div className="min-h-dvh">
        <Navbar user={user} />
        <main className={mainClass}>
          <SessionsSkeleton withAction={isAdmin} />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh">
      <Navbar user={user} />

      <main className={mainClass}>
        <PageHeader
          title="Danh Sách Buổi Đánh"
          badge={data && <StatusBadge tone="neutral">{data.counts.ALL} buổi</StatusBadge>}
          description="Quản lý lịch sân, điểm danh người chơi và quyết toán chi phí"
          toolbar={
            <>
              <div className={sessionSearchActionsClass}>
                <div className={`min-w-0 flex-1 [&>div]:w-full ${sessionSearchWidthClass}`}>
                  <SearchInput placeholder="Tìm theo mã, ngày, sân..." value={searchQuery} onChange={setSearchQuery} />
                </div>
                {isAdmin && (
                  <LinkButton href="/sessions/create" className={`${primaryButtonClass} shrink-0`}>
                    <Plus size={iconSize} />
                    Tạo buổi mới
                  </LinkButton>
                )}
              </div>
              <MorphFilterTabs<FilterStatus>
                className="sm:order-first [&_[data-slot=tab][data-selected=true]]:bg-surface!"
                tabs={filterTabs}
                activeTab={filter}
                onTabChange={setFilter}
              />
            </>
          }
        />

        {error && (
          <Alert tone="danger">
            <AlertCircle size={iconSize} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </Alert>
        )}

        {!data ? null : data.sessions.length === 0 ? (
          loading ? <SessionsTableSkeleton /> : (
            <EmptyState
              icon={<Calendar size={iconSize} />}
              action={
                isAdmin && !appliedQuery ? (
                  <LinkButton href="/sessions/create" className={primaryButtonClass}>
                    <Plus size={iconSize} />
                    Tạo buổi đánh đầu tiên
                  </LinkButton>
                ) : undefined
              }
            >
              <h3 className="font-semibold text-ink text-sm">
                {appliedQuery ? 'Không tìm thấy buổi đánh phù hợp' : 'Chưa có buổi đánh nào trong mục này'}
              </h3>
              <p className="text-sm text-muted">
                {appliedQuery
                  ? 'Thử tìm kiếm với từ khóa khác hoặc xóa bộ lọc.'
                  : 'Tất cả các buổi đánh, lịch điểm danh và quyết toán theo từng ngày sẽ được lưu trữ tại đây.'}
              </p>
            </EmptyState>
          )
        ) : (
          <SessionList
            label="Danh Sách Buổi Đánh"
            sessions={data.sessions}
            pageInfo={data.pagination}
            onPageChange={setPage}
            loading={loading}
          />
        )}
      </main>
    </div>
  );
}
