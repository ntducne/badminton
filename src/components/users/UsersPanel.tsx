'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { addToast } from '@heroui/react';
import { UserPlus, Users } from 'lucide-react';
import { useConfirm } from '@/components/confirm';
import { LinkButton } from '@/components/LinkButton';
import { MorphFilterTabs, type MorphTabItem } from '@/components/motion';
import { requestJson, useSubmit } from '@/components/quarters/api';
import { UsersSkeleton } from '@/components/skeletons';
import { SearchInput } from '@/components/SearchInput';
import { iconSize, primaryButtonClass } from '@/components/styles';
import { Alert, EmptyState, PageHeader } from '@/components/ui';
import { countUsers, filterUsers, type UserFilter, type UserRow } from '@/components/users/user-format';
import { UserList } from '@/components/users/UserList';
import type { AuthSessionUser } from '@/lib/auth';
import { getErrorMessage } from '@/lib/errors';
import { LABELS } from '@/lib/labels';

export function UsersPanel({ user }: { user: AuthSessionUser }) {
  const router = useRouter();
  const [data, setData] = useState<UserRow[] | null>(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<UserFilter>('ALL');
  const [query, setQuery] = useState('');
  const confirm = useConfirm();

  const load = useCallback(async () => {
    try {
      const { users } = await requestJson<{ users: UserRow[] }>('/api/users');
      setData(users);
      setError('');
    } catch (reason: unknown) {
      setError(getErrorMessage(reason));
    }
  }, []);

  const reload = useCallback(async () => {
    await load();
    router.refresh();
  }, [load, router]);

  useEffect(() => {
    const timeout = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timeout);
  }, [load]);

  const [resettingId, setResettingId] = useState<string>();
  const { submit } = useSubmit(reload);

  const resetPassword = async (target: UserRow) => {
    const { confirmed } = await confirm({ message: LABELS.confirmResetPassword(target.name), tone: 'warning' });
    if (!confirmed) return;
    await submit(async () => {
      setResettingId(target.id);
      try {
        await requestJson(`/api/users/${target.id}/reset-password`, 'POST');
        addToast({ title: LABELS.passwordReset, color: 'success' });
      } finally {
        setResettingId(undefined);
      }
    }, true);
  };

  const counts = countUsers(data ?? []);
  const tabs: MorphTabItem<UserFilter>[] = [
    { id: 'ALL', label: LABELS.all, count: counts.ALL },
    { id: 'ADMIN', label: LABELS.admin, count: counts.ADMIN },
    { id: 'OWNER', label: LABELS.owner, count: counts.OWNER },
    { id: 'USER', label: LABELS.members, count: counts.USER },
    { id: 'INACTIVE', label: LABELS.locked, count: counts.INACTIVE },
  ];
  const visible = filterUsers(data ?? [], filter, query);

  return (
    <>
      {!data && !error && <UsersSkeleton />}
      {error && <Alert tone="danger">{error}</Alert>}
      {data && (
        <>
          <PageHeader
            title={LABELS.members}
            className="xl:[&>div:last-child]:max-w-[85%]"
            toolbar={(
              <>
                <div className="min-w-0 flex-1 basis-40 sm:flex-none">
                  <SearchInput placeholder={LABELS.searchByNameOrPhone} value={query} onChange={setQuery} />
                </div>
                <LinkButton href="/members/new" className={primaryButtonClass}>
                  <UserPlus size={iconSize} />
                  {LABELS.addUser}
                </LinkButton>
                <MorphFilterTabs<UserFilter> tabs={tabs} activeTab={filter} onTabChange={setFilter} className="sm:ml-auto" />
              </>
            )}
          />
          {visible.length > 0 ? (
            <UserList
              users={visible}
              actor={user}
              busyId={resettingId}
              onResetPassword={resetPassword}
            />
          ) : (
            <EmptyState icon={<Users size={iconSize} />}>
              <p>{LABELS.noUsersFound}</p>
            </EmptyState>
          )}
        </>
      )}
    </>
  );
}
