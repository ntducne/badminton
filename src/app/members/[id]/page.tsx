'use client';

import React, { use, useCallback } from 'react';
import { FormRoute } from '@/components/FormPage';
import { requestJson } from '@/components/quarters/api';
import { UserForm } from '@/components/users/UserForm';
import type { UserRow } from '@/components/users/user-format';
import type { AuthSessionUser } from '@/lib/auth';
import { LABELS } from '@/lib/labels';
import { canEditUser } from '@/lib/policy';

export default function MemberFormPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const load = useCallback(async () => {
    if (id === 'new') return undefined;
    const [{ users }, { user: actor }] = await Promise.all([
      requestJson<{ users: UserRow[] }>('/api/users'),
      requestJson<{ user: AuthSessionUser | null }>('/api/auth/me'),
    ]);
    const target = users.find((item) => item.id === id);
    if (!target) throw new Error(LABELS.noUsersFound);
    if (actor && !canEditUser(actor, target)) throw new Error('Bạn không có quyền thực hiện thao tác này');
    return target;
  }, [id]);

  return (
    <FormRoute load={load} backHref="/members">
      {(target, { user, close, reload }) => <UserForm user={target} actor={user} reload={reload} onClose={close} />}
    </FormRoute>
  );
}
