'use client';

import React from 'react';
import Link from 'next/link';
import { Button, Tooltip } from '@heroui/react';
import { KeyRound, Pencil } from 'lucide-react';
import { DataTable, type DataColumn } from '@/components/DataTable';
import { iconSize, quietIconButtonClass } from '@/components/styles';
import { Panel, StatusBadge } from '@/components/ui';
import { LABELS } from '@/lib/labels';
import { canEditUser, canResetPassword, type Actor } from '@/lib/policy';
import { ROLE_LABELS, type UserRow } from './user-format';

type ActionProps = {
  actor: Actor;
  busyId?: string;
  onResetPassword: (user: UserRow) => void;
};

function genderLabel(user: UserRow) {
  return user.gender ? (user.gender === 'MALE' ? LABELS.male : LABELS.female) : '';
}

function RoleBadge({ role }: { role: UserRow['role'] }) {
  return <StatusBadge tone={role === 'USER' ? 'neutral' : 'accent'}>{ROLE_LABELS[role]}</StatusBadge>;
}

function UserActions({ user, actor, busyId, onResetPassword }: ActionProps & { user: UserRow }) {
  const canEdit = canEditUser(actor, user);
  const canReset = canResetPassword(actor, user);
  if (!canEdit && !canReset) return null;

  return (
    <div className="flex shrink-0 items-center gap-1">
      {canEdit && (
        <Button
          isIconOnly
          variant="light"
          as={Link}
          href={`/members/${user.id}`}
          aria-label={LABELS.edit}
          className={quietIconButtonClass}
        >
          <Pencil size={iconSize} />
        </Button>
      )}
      {canReset && (
        <Tooltip
          content={LABELS.resetPassword}
          closeDelay={0}
          classNames={{ content: 'rounded-lg bg-strong text-xs font-medium text-on-strong' }}
        >
          <Button
            isIconOnly
            variant="light"
            onPress={() => onResetPassword(user)}
            isLoading={busyId === user.id}
            isDisabled={Boolean(busyId)}
            aria-label={LABELS.resetPassword}
            className={quietIconButtonClass}
          >
            <KeyRound size={iconSize} />
          </Button>
        </Tooltip>
      )}
    </div>
  );
}

export function UserList({ users, actor, busyId, onResetPassword }: {
  users: UserRow[];
  actor: Actor;
  busyId?: string;
  onResetPassword: (user: UserRow) => void;
}) {
  const actionProps = { actor, busyId, onResetPassword };
  const columns: DataColumn<UserRow>[] = [
    {
      key: 'name',
      label: LABELS.fullName,
      className: '[overflow-wrap:anywhere]',
      render: (user) => <span className="font-semibold">{user.name}</span>,
    },
    { key: 'role', label: LABELS.role, render: (user) => <RoleBadge role={user.role} /> },
    {
      key: 'status',
      label: LABELS.status,
      render: (user) => (user.isActive
        ? <StatusBadge tone="success">{LABELS.quarterActive}</StatusBadge>
        : <StatusBadge tone="danger">{LABELS.locked}</StatusBadge>),
    },
    { key: 'username', label: LABELS.username, className: 'text-muted! [overflow-wrap:anywhere]', render: (user) => user.username },
    { key: 'phone', label: LABELS.phone, className: 'text-muted! tabular-nums whitespace-nowrap', render: (user) => user.phone },
    { key: 'gender', label: LABELS.gender, render: genderLabel },
    ...(users.some((user) => canEditUser(actor, user) || canResetPassword(actor, user))
      ? [{
          key: 'actions',
          label: '',
          align: 'end' as const,
          render: (user: UserRow) => (
            <div className="flex justify-end">
              <UserActions user={user} {...actionProps} />
            </div>
          ),
        }]
      : []),
  ];

  return (
    <DataTable label={LABELS.members} columns={columns} rows={users} rowKey={(user) => user.id}>
      {(visible) => (
        <Panel flush>
          <div className="divide-y divide-line">
            {visible.map((user) => {
              const details = [user.username, user.phone, genderLabel(user)].filter(Boolean).join(' • ');
              return (
                <div key={user.id} className="min-w-0 px-3.5 py-2.5">
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1.5">
                      <div className="text-sm font-semibold text-ink [overflow-wrap:anywhere]">{user.name}</div>
                      <div className="flex min-w-0 flex-wrap gap-1.5">
                        <RoleBadge role={user.role} />
                        {!user.isActive && <StatusBadge tone="danger">{LABELS.locked}</StatusBadge>}
                      </div>
                    </div>
                    <UserActions user={user} {...actionProps} />
                  </div>
                  {details && <p className="mt-1.5 text-xs leading-snug text-muted tabular-nums [overflow-wrap:anywhere]">{details}</p>}
                </div>
              );
            })}
          </div>
        </Panel>
      )}
    </DataTable>
  );
}
