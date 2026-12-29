'use client';

import React, { useEffect, useState } from 'react';
import { addToast, Select, SelectItem } from '@heroui/react';
import { getErrorMessage } from '@/lib/errors';
import { LABELS } from '@/lib/labels';
import { selectClassNames } from './styles';

type CollectorUser = { id: string; name: string; isActive: boolean };

export function useActiveUsers(enabled: boolean) {
  const [users, setUsers] = useState<CollectorUser[]>([]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    fetch('/api/users')
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (active) setUsers((data.users as CollectorUser[]).filter((user) => user.isActive));
      })
      .catch((reason: unknown) => {
        if (active) addToast({ title: getErrorMessage(reason), color: 'danger' });
      });
    return () => { active = false; };
  }, [enabled]);

  return users;
}

export function CollectorSelect({ users, value, onChange }: {
  users: CollectorUser[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select
      label={LABELS.collector}
      labelPlacement="outside"
      placeholder=" "
      selectedKeys={value ? [value] : []}
      onSelectionChange={(keys) => onChange(keys === 'all' ? '' : String([...keys][0] ?? ''))}
      variant="bordered"
      classNames={selectClassNames}
    >
      {users.map((user) => <SelectItem key={user.id}>{user.name}</SelectItem>)}
    </Select>
  );
}
