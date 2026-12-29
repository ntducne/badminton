'use client';

import React, { useState } from 'react';
import { FormPage } from '@/components/FormPage';
import { useRouter } from 'next/navigation';
import { addToast, Select, SelectItem, Switch } from '@heroui/react';
import { useConfirm } from '@/components/confirm';
import { GenderRadio } from '@/components/GenderRadio';
import { requestJson, useSubmit } from '@/components/quarters/api';
import { fieldGridClass, TextField } from '@/components/session-costs/fields';
import { selectClassNames } from '@/components/styles';
import { LABELS } from '@/lib/labels';
import { canAssignRole, type Actor } from '@/lib/policy';
import type { Role } from '@/lib/types';
import {
  createBody, hasProfileChanges, isValidPhone, isValidUsername, ROLE_LABELS, updateBody, userForm, type UserFormValues, type UserRow,
} from './user-format';

const ROLES: Role[] = ['ADMIN', 'OWNER', 'USER'];

const keepData = async () => {};

export function UserForm({ user, actor, reload, onClose }: {
  user?: UserRow;
  actor: Actor;
  reload: () => Promise<void>;
  onClose: () => void;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [form, setForm] = useState(() => userForm(user));
  const { saving, error, submit } = useSubmit(keepData);
  const isSelf = user?.id === actor.id;
  const canPickRole = actor.role === 'ADMIN' && (!user || canAssignRole(actor, user));
  const phoneValid = !form.phone.trim() || isValidPhone(form.phone);
  const usernameValid = !form.username.trim() || isValidUsername(form.username);
  const canLogin = Boolean(form.phone.trim() || form.username.trim());

  const set = <Key extends keyof UserFormValues>(key: Key) => (value: UserFormValues[Key]) => (
    setForm((current) => ({ ...current, [key]: value }))
  );

  const send = async (task: () => Promise<unknown>) => {
    try {
      await task();
    } catch (reason: unknown) {
      await reload();
      router.refresh();
      throw reason;
    }
    router.refresh();
  };

  const save = () => submit(async () => {
    if (!user) {
      await send(() => requestJson('/api/users', 'POST', createBody(form, canPickRole)));
      addToast({ title: LABELS.userAdded, color: 'success' });
      onClose();
      return;
    }
    const roleChanged = canPickRole && form.role !== user.role;
    if (roleChanged) {
      const { confirmed } = await confirm({ message: LABELS.confirmRoleChange(user.name, ROLE_LABELS[form.role]) });
      if (!confirmed) return;
    }
    if (!isSelf && user.isActive && !form.isActive) {
      const { confirmed } = await confirm({ message: LABELS.confirmLock(user.name), tone: 'danger' });
      if (!confirmed) return;
    }
    await send(async () => {
      if (hasProfileChanges(user, form, isSelf)) {
        await requestJson(`/api/users/${user.id}`, 'PUT', updateBody(form, isSelf));
      }
      if (roleChanged) await requestJson(`/api/users/${user.id}/role`, 'PUT', { role: form.role });
    });
    onClose();
  });

  return (
    <FormPage
      title={user ? LABELS.editUser : LABELS.addUser}
      error={error}
      saving={saving}
      canSave={Boolean(form.name.trim()) && canLogin && phoneValid && usernameValid}
      onClose={onClose}
      onSave={save}
    >
      <div className={`${fieldGridClass} lg:grid-cols-3`}>
        <TextField label={LABELS.fullName} value={form.name} onChange={set('name')} />
        <TextField
          label={LABELS.username}
          value={form.username}
          onChange={set('username')}
          maxLength={30}
          isRequired={!form.phone.trim()}
          error={usernameValid ? undefined : LABELS.usernameInvalid}
        />
        <TextField
          label={LABELS.phone}
          type="tel"
          value={form.phone}
          onChange={set('phone')}
          maxLength={15}
          isRequired={!form.username.trim()}
          error={phoneValid ? undefined : LABELS.phoneInvalid}
        />
      </div>
      <div className={`${fieldGridClass} items-start lg:grid-cols-3`}>
        <TextField label={LABELS.email} value={form.email} onChange={set('email')} isRequired={false} />
        <GenderRadio value={form.gender} onChange={set('gender')} />
        {canPickRole && (
          <Select
            label={LABELS.role}
            labelPlacement="outside"
            selectedKeys={[form.role]}
            onSelectionChange={(keys) => {
              if (keys !== 'all') set('role')(String([...keys][0]) as Role);
            }}
            disallowEmptySelection
            isRequired
            variant="bordered"
            classNames={selectClassNames}
          >
            {ROLES.map((role) => <SelectItem key={role}>{ROLE_LABELS[role]}</SelectItem>)}
          </Select>
        )}
      </div>
      {user && !isSelf && (
        <Switch isSelected={form.isActive} onValueChange={set('isActive')} classNames={{ base: 'm-0 min-h-11 min-w-11 md:min-h-9', label: 'text-sm text-ink' }}>
          {LABELS.allowLogin}
        </Switch>
      )}
      <div className={fieldGridClass}>
        <TextField label={LABELS.bankName} value={form.bankName} onChange={set('bankName')} maxLength={100} isRequired={false} />
        <TextField label={LABELS.bankAccount} value={form.bankAccount} onChange={set('bankAccount')} maxLength={50} isRequired={false} />
      </div>
    </FormPage>
  );
}
