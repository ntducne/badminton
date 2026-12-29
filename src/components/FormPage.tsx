'use client';

import React, { createContext, useCallback, useContext, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@heroui/react';
import { BackButton } from '@/components/BackButton';
import { Navbar } from '@/components/Navbar';
import { requestJson } from '@/components/quarters/api';
import { flatButtonClass, mainClass, primaryButtonClass } from '@/components/styles';
import { FormSkeleton } from '@/components/skeletons';
import { useLatest } from '@/components/treasury/useLatest';
import { Alert, PageHeader, Panel } from '@/components/ui';
import type { AuthSessionUser } from '@/lib/auth';
import { LABELS } from '@/lib/labels';
import { isManager } from '@/lib/policy';

const FormRouteContext = createContext({ leaving: false, backHref: '' });

export function FormPage({
  title, description, error, saving: submitting, canSave, saveLabel = LABELS.save, hideSave, onClose, onSave, children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  error: string;
  saving: boolean;
  canSave: boolean;
  saveLabel?: string;
  hideSave?: boolean;
  onClose: () => void;
  onSave: () => void;
  children: React.ReactNode;
}) {
  const { leaving, backHref } = useContext(FormRouteContext);
  const saving = submitting || leaving;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canSave && !saving) onSave();
  };

  return (
    <>
      {backHref && <BackButton href={backHref} />}
      <PageHeader title={title} description={description} />
      <Panel>
        <form onSubmit={handleSubmit} className="min-w-0 space-y-3.5">
          {error && <Alert tone="danger">{error}</Alert>}
          {children}
          <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3">
            <Button isDisabled={saving} onPress={onClose} className={`${flatButtonClass} flex-1 sm:flex-none`}>
              {LABELS.cancel}
            </Button>
            {!hideSave && (
              <Button
                type="submit"
                isLoading={saving}
                isDisabled={!canSave}
                className={`${primaryButtonClass} flex-1 sm:flex-none`}
              >
                {saveLabel}
              </Button>
            )}
          </div>
        </form>
      </Panel>
    </>
  );
}

export function FormRoute<T>({ load, backHref, managerOnly = true, children }: {
  load: () => Promise<T>;
  backHref: string;
  managerOnly?: boolean;
  children: (data: T, page: { user: AuthSessionUser; close: () => void; reload: () => Promise<void> }) => React.ReactNode;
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
  const { data: page, error, reload } = useLatest(loadPage);
  const close = () => startLeaving(() => router.replace(backHref));

  return (
    <div className="min-h-dvh">
      <Navbar user={page?.user ?? null} />
      <main className={mainClass}>
        {!page && !error && <FormSkeleton />}
        {!page && error && <BackButton href={backHref} />}
        {error && <Alert tone="danger">{error}</Alert>}
        {page && (
          <FormRouteContext.Provider value={{ leaving, backHref }}>
            {children(page.data, { user: page.user, close, reload })}
          </FormRouteContext.Provider>
        )}
      </main>
    </div>
  );
}
