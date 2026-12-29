'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { LinkButton } from '@/components/LinkButton';
import { Navbar } from '@/components/Navbar';
import { requestJson } from '@/components/quarters/api';
import { QuarterList } from '@/components/quarters/QuarterList';
import { QuartersSkeleton } from '@/components/skeletons';
import { iconSize, mainClass, primaryButtonClass } from '@/components/styles';
import { Alert, PageHeader } from '@/components/ui';
import type { AuthSessionUser } from '@/lib/auth';
import { getErrorMessage } from '@/lib/errors';
import { LABELS } from '@/lib/labels';
import { isManager } from '@/lib/policy';
import type { QuarterRow } from '@/lib/types';

type Data = { quarters: QuarterRow[]; user: AuthSessionUser | null };

export default function QuartersPage() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [{ quarters }, { user }] = await Promise.all([
        requestJson<{ quarters: QuarterRow[] }>('/api/quarters'),
        requestJson<{ user: AuthSessionUser | null }>('/api/auth/me'),
      ]);
      setData({ quarters, user });
      setError('');
    } catch (reason: unknown) {
      setError(getErrorMessage(reason));
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timeout);
  }, [load]);

  const canManage = data?.user ? isManager(data.user) : false;

  return (
    <div className="min-h-dvh">
      <Navbar user={data?.user ?? null} />

      <main className={mainClass}>
        {!data && !error && <QuartersSkeleton />}
        {error && <Alert tone="danger">{error}</Alert>}
        {data && (
          <>
            <PageHeader
              title={LABELS.fixedQuarters}
              className="max-sm:flex-row max-sm:items-center max-sm:justify-between"
              actions={canManage ? (
                <LinkButton href="/quarters/new" className={primaryButtonClass}>
                  <Plus size={iconSize} />
                  {LABELS.createQuarter}
                </LinkButton>
              ) : undefined}
            />
            <QuarterList quarters={data.quarters} />
          </>
        )}
      </main>
    </div>
  );
}
