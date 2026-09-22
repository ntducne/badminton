'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardBody, Input, Button } from '@heroui/react';
import { LogIn, AlertCircle, Phone, Lock } from 'lucide-react';
import { getErrorMessage } from '@/lib/errors';

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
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
        body: JSON.stringify({ phone, password }),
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
    <div className="club-login min-h-screen flex items-center justify-center p-4 bg-[#FBF9F5]">
      <Card className="max-w-md w-full p-2 sm:p-4 bg-white border border-[#EAE5DC] shadow-sm rounded-2xl">
        <CardBody className="gap-5">
          <div className="text-center pt-2">
            <div className="club-login-mark w-16 h-16 flex items-center justify-center mx-auto text-3xl mb-3 shadow-xs">
              🏸
            </div>
            <h1 className="text-2xl font-bold text-[#1A1D20] tracking-tight">Đội Nhóm Cầu Lông</h1>
            <p className="text-xs sm:text-sm text-[#7E868F] mt-1">Đăng nhập tài khoản thành viên</p>
          </div>

          {error && (
            <div className="p-3 bg-[#FDF4F4] border border-[#F1CECE] text-[#9B3D3D] text-xs rounded-xl flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <Input
              type="tel"
              label="Số điện thoại"
              labelPlacement="outside"
              placeholder="Nhập số điện thoại đã đăng ký"
              value={phone}
              onValueChange={setPhone}
              isRequired
              variant="bordered"
              radius="lg"
              startContent={<Phone size={16} className="text-[#8C939B]" />}
              classNames={{
                inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                label: 'text-xs font-semibold text-[#4B5259]',
              }}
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
              radius="lg"
              startContent={<Lock size={16} className="text-[#8C939B]" />}
              classNames={{
                inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                label: 'text-xs font-semibold text-[#4B5259]',
              }}
            />

            <Button
              type="submit"
              color="primary"
              size="lg"
              isLoading={loading}
              startContent={!loading && <LogIn size={18} />}
              className="w-full font-bold rounded-xl mt-2 shadow-xs bg-[#24282D] text-[#FBF9F5] hover:bg-[#353A42]"
            >
              {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </Button>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
