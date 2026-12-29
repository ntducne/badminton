'use client';

import React, { createContext, useCallback, useContext, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { FormPage } from '@/components/FormPage';
import { BackButton } from '@/components/BackButton';
import { Navbar } from '@/components/Navbar';
import { requestJson } from '@/components/quarters/api';
import { mainClass } from '@/components/styles';
import { useLatest } from '@/components/treasury/useLatest';
import { Alert } from '@/components/ui';
import type { AuthSessionUser } from '@/lib/auth';
import { isManager } from '@/lib/policy';

const FormNavigation = createContext({ leaving: false });

export function SessionFormRoute<T>({ load, backHref, managerOnly = true, showBack = true, skeleton, children }: {
  load: () => Promise<T>;
  backHref: string;
  managerOnly?: boolean;
  showBack?: boolean;
  skeleton: React.ReactNode;
  children: (data: T, close: () => void) => React.ReactNode;
}) {
  const router = useRouter();
  const [leaving, startLeaving] = useTransition();
  const loadPage = useCallback(async () => {
    const { user } = await requestJson<{ user: AuthSessionUser | null }>('/api/auth/me');
    if (!user || (managerOnly && !isManager(user))) {
      router.replace(user ? backHref : '/login');
      return null;
    }
    return { user, data: await load() };
  }, [load, backHref, managerOnly, router]);
  const { data: page, error } = useLatest(loadPage);
  const close = () => startLeaving(() => router.replace(backHref));

  return (
    <div className="min-h-dvh">
      <Navbar user={page?.user ?? null} />
      <main className={mainClass}>
        {!page && !error && skeleton}
        {((page && showBack) || (!page && error)) && <BackButton href={backHref} />}
        {error && <Alert tone="danger">{error}</Alert>}
        {page && <FormNavigation.Provider value={{ leaving }}>{children(page.data, close)}</FormNavigation.Provider>}
      </main>
    </div>
  );
}

export function SessionForm({ saving, ...props }: React.ComponentProps<typeof FormPage>) {
  const { leaving } = useContext(FormNavigation);
  return <FormPage {...props} saving={saving || leaving} />;
}
