'use client';

import React, { use, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { BackButton } from '@/components/BackButton';
import { Navbar } from '@/components/Navbar';
import { DiffPayload, RequestId } from '@/components/audit/AuditList';
import { requestJson } from '@/components/quarters/api';
import { AuditDetailSkeleton } from '@/components/skeletons';
import { mainClass } from '@/components/styles';
import { useLatest } from '@/components/treasury/useLatest';
import { Alert, PageHeader, Panel } from '@/components/ui';
import type { AuthSessionUser } from '@/lib/auth';
import { isManager } from '@/lib/policy';
import type { AuditLog } from '@/lib/types';

export default function AuditDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const load = useCallback(async () => {
    const { user } = await requestJson<{ user: AuthSessionUser | null }>('/api/auth/me');
    if (!user || !isManager(user)) {
      router.replace(user ? '/audit' : '/login');
      return null;
    }
    const logId = encodeURIComponent(decodeURIComponent(id));
    const { log } = await requestJson<{ log: AuditLog }>(`/api/audit/${logId}`);
    return { user, log };
  }, [id, router]);
  const { data, error } = useLatest(load);

  return (
    <div className="min-h-dvh">
      <Navbar user={data?.user ?? null} />
      <main className={mainClass}>
        {!data && !error && <AuditDetailSkeleton />}
        {(data || error) && <BackButton href="/audit" />}
        {error && <Alert tone="danger">{error}</Alert>}
        {data && (
          <>
            <PageHeader title="Chi tiết thay đổi (Diff payload)" />
            <Panel flush>
              <div className="border-b border-line px-3.5 py-2.5">
                <RequestId log={data.log} />
              </div>
              <DiffPayload log={data.log} className="rounded-t-none! bg-surface!" />
            </Panel>
          </>
        )}
      </main>
    </div>
  );
}
