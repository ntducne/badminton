'use client';

import React, { use, useCallback } from 'react';
import { FormRoute } from '@/components/FormPage';
import { MemberForm } from '@/components/members/MemberForm';
import { requestJson } from '@/components/quarters/api';
import { loadOpenQuarter } from '@/components/quarters/load-quarter';
import type { UserRow } from '@/components/users/user-format';
import type { AuthSessionUser } from '@/lib/auth';
import type { MemberReport } from '@/lib/types';

export default function QuarterMemberPage({ params }: { params: Promise<{ id: string; memberId: string }> }) {
  const { id, memberId } = use(params);
  const load = useCallback(async () => {
    const [{ quarter }, { members }, { users }, { user }] = await Promise.all([
      loadOpenQuarter(id),
      requestJson<{ members: MemberReport[] }>(`/api/members?quarterId=${encodeURIComponent(id)}`),
      requestJson<{ users: UserRow[] }>('/api/users'),
      requestJson<{ user: AuthSessionUser | null }>('/api/auth/me'),
    ]);
    if (memberId === 'new') {
      const joined = new Set(members.map((item) => item.userId));
      return { quarter, member: null, people: users.filter((item) => item.isActive && !joined.has(item.id)) };
    }
    const member = members.find((item) => item.id === memberId);
    if (!member) throw new Error('Không tìm thấy thành viên trong quý');
    if (user && member.userId === user.id) throw new Error('Tài khoản đang đăng nhập không thể sửa chính nó');
    return { quarter, member, people: [{ id: member.userId, name: member.name }] };
  }, [id, memberId]);

  return (
    <FormRoute load={load} backHref={`/quarters/${id}`}>
      {({ quarter, member, people }, { close, reload }) => (
        <MemberForm quarter={quarter} member={member} people={people} onClose={close} reload={reload} />
      )}
    </FormRoute>
  );
}
