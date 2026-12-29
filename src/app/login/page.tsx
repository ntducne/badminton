'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Input, Button } from '@heroui/react';
import { LogIn, AlertCircle, UserRound, Lock } from 'lucide-react';
import { getErrorMessage } from '@/lib/errors';
import { LABELS } from '@/lib/labels';
import { ThemeToggle } from '@/components/ThemeToggle';
import { iconSize, inputClassNames, primaryButtonClass } from '@/components/styles';
import { Alert, PageHeader, Panel } from '@/components/ui';

export default function LoginPage() {
  const router = useRouter();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Đăng nhập thất bại');
      }

      router.push('/');
      router.refresh();
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Lỗi đăng nhập'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative grid min-h-dvh place-items-center bg-canvas px-3 py-18 sm:px-6">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <Panel flush className="w-full max-w-100 md:max-w-3xl">
        <div className="grid min-w-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div className="p-4 pb-2 md:p-6">
            <PageHeader title="Đội Nhóm Cầu Lông" description="Đăng nhập tài khoản thành viên" />
          </div>
          <form onSubmit={handleLogin} className="min-w-0 space-y-3.5 p-4 md:border-l md:border-line md:p-6">
            {error && (
              <Alert tone="danger">
                <AlertCircle size={iconSize} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </Alert>
            )}
            <Input
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              label={LABELS.loginAccount}
              labelPlacement="outside"
              placeholder=" "
              value={login}
              onValueChange={setLogin}
              isRequired
              variant="bordered"
              radius="md"
              startContent={<UserRound size={iconSize} className="shrink-0 text-muted" />}
              classNames={inputClassNames}
            />

            <Input
              type="password"
              label="Mật khẩu"
              labelPlacement="outside"
              placeholder="Nhập mật khẩu"
              value={password}
              onValueChange={setPassword}
              isRequired
              variant="bordered"
              radius="md"
              startContent={<Lock size={iconSize} className="shrink-0 text-muted" />}
              classNames={inputClassNames}
            />

            <Button
              type="submit"
              color="primary"
              isLoading={loading}
              startContent={!loading && <LogIn size={iconSize} />}
              className={`${primaryButtonClass} w-full`}
            >
              {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </Button>
          </form>
        </div>
      </Panel>
    </main>
  );
}
