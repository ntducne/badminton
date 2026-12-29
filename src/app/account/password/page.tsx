'use client';

import React, { useState } from 'react';
import { addToast, Button, Input } from '@heroui/react';
import { Eye, EyeOff } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { iconSize, inputClassNames, mainClass, primaryButtonClass, quietIconButtonClass } from '@/components/styles';
import { Alert, PageHeader, Panel } from '@/components/ui';
import { getErrorMessage } from '@/lib/errors';
import { LABELS } from '@/lib/labels';

function PasswordInput({ label, value, onChange, autoComplete, minLength, errorMessage }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  minLength?: number;
  errorMessage?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <Input
      type={visible ? 'text' : 'password'}
      label={label}
      labelPlacement="outside"
      placeholder=" "
      value={value}
      onValueChange={onChange}
      autoComplete={autoComplete}
      minLength={minLength}
      maxLength={128}
      isRequired
      {...(errorMessage ? { isInvalid: true, errorMessage } : {})}
      variant="bordered"
      radius="md"
      endContent={
        <Button
          isIconOnly
          variant="light"
          size="sm"
          aria-label={visible ? LABELS.hidePassword : LABELS.showPassword}
          onPress={() => setVisible((previous) => !previous)}
          className={`${quietIconButtonClass} -mr-2 shrink-0`}
        >
          {visible ? <EyeOff size={iconSize} /> : <Eye size={iconSize} />}
        </Button>
      }
      classNames={inputClassNames}
    />
  );
}

export default function ChangePasswordPage() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const mismatch = confirmPassword !== '' && confirmPassword !== newPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) return;
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      addToast({ title: LABELS.passwordChanged, color: 'success' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh">
      <Navbar user={null} />

      <main className={mainClass}>
        <PageHeader title={LABELS.changePassword} />

        <Panel>
          <form onSubmit={handleSubmit} className="min-w-0 space-y-3.5">
            {error && <Alert tone="danger">{error}</Alert>}
            <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-4">
              <PasswordInput
                label={LABELS.currentPassword}
                value={currentPassword}
                onChange={setCurrentPassword}
                autoComplete="current-password"
              />
              <div className="grid min-w-0 items-start gap-3 border-t border-line pt-3 sm:grid-cols-2 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
                <PasswordInput
                  label={LABELS.newPassword}
                  value={newPassword}
                  onChange={setNewPassword}
                  autoComplete="new-password"
                  minLength={6}
                />
                <PasswordInput
                  label={LABELS.confirmPassword}
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  autoComplete="new-password"
                  minLength={6}
                  errorMessage={mismatch ? LABELS.passwordMismatch : undefined}
                />
              </div>
            </div>
            <div className="flex justify-end border-t border-line pt-3">
              <Button type="submit" isLoading={loading} className={`${primaryButtonClass} w-full sm:w-auto`}>
                {LABELS.changePassword}
              </Button>
            </div>
          </form>
        </Panel>
      </main>
    </div>
  );
}
