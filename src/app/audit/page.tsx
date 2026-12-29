'use client';

import React from 'react';
import { Navbar } from '@/components/Navbar';
import { AuditSkeleton } from '@/components/skeletons';
import { AuditList } from '@/components/audit/AuditList';
import { requestJson } from '@/components/quarters/api';
import { iconSize, mainClass } from '@/components/styles';
import { useLatest } from '@/components/treasury/useLatest';
import { usePagedList } from '@/components/usePagedList';
import { PageHeader, EmptyState, Alert } from '@/components/ui';
import type { AuthSessionUser } from '@/lib/auth';
import type { PagedAuditLogs } from '@/lib/pagination';
import { AlertCircle, ScrollText } from 'lucide-react';

const loadUser = () => requestJson<{ user: AuthSessionUser | null }>('/api/auth/me');

export default function AuditPage() {
  const me = useLatest(loadUser);
  const list = usePagedList<PagedAuditLogs>('/api/audit');
  const user = me.data?.user ?? null;
  const error = list.error || me.error;

  return (
    <div className="min-h-dvh">
      <Navbar user={user} />

      <main className={mainClass}>
        <PageHeader
          title="Nhật Ký Kiểm Toán"
          description="Lưu vết và kiểm soát toàn bộ các thay đổi nhạy cảm trong hệ thống"
        />

        {!list.data && !error && <AuditSkeleton showHeader={false} />}

        {error && (
          <Alert tone="danger">
            <AlertCircle size={iconSize} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </Alert>
        )}

        {!list.loading && !error && list.data?.logs.length === 0 && (
          <EmptyState icon={<ScrollText size={iconSize} />}>
            <h2 className="text-base font-semibold text-ink">Chưa có nhật ký kiểm toán</h2>
            <p>
              Mọi hành động quan trọng như sửa, xóa buổi đánh, xuất file hoặc đối soát quý sẽ được lưu vết tại đây.
            </p>
          </EmptyState>
        )}

        {list.data && list.data.logs.length > 0 && (
          <AuditList
            logs={list.data.logs}
            pageInfo={list.data.pagination}
            onPageChange={list.setPage}
            loading={list.loading}
          />
        )}
      </main>
    </div>
  );
}
