'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Avatar, Button, Tooltip } from '@heroui/react';
import {
  Home,
  CalendarDays,
  Package,
  Users,
  Wallet,
  LogOut,
  ChevronRight,
  LogIn,
  ScrollText,
} from 'lucide-react';
import { AuthSessionUser } from '@/lib/auth';

interface NavbarProps {
  user: AuthSessionUser | null;
}

export function Navbar({ user }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const navItems = [
    { label: 'Tổng quan', href: '/', icon: Home },
    { label: 'Buổi đánh', href: '/sessions', icon: CalendarDays },
    { label: 'Kho cầu', href: '/shuttlecock', icon: Package },
    { label: 'Thành viên', href: '/members', icon: Users },
    { label: 'Quỹ chung', href: '/treasury', icon: Wallet },
    ...(user ? [{ label: 'Audit', href: '/audit', icon: ScrollText }] : []),
  ];

  const current = navItems.find(
    (item) => pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href))
  );

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="club-sidebar">
        <Link href="/" className="club-brand">
          <span className="club-brand-mark">
            🏸<i />
          </span>
          cầu<span>.</span>
        </Link>

        <div className="club-team">
          <span className="club-team-icon">🏸</span>
          <div>
            <strong>Đội cầu lông</strong>
            <small>Quý đang hoạt động</small>
          </div>
          <ChevronRight size={15} />
        </div>

        <span className="club-nav-label">QUẢN LÝ ĐỘI</span>

        <nav>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = current?.href === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`club-nav-item ${active ? 'active' : ''}`}
              >
                {active && (
                  <motion.span
                    layoutId="desktop-nav-highlight"
                    className="club-nav-highlight"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  />
                )}
                <Icon size={17} />
                <span>{item.label}</span>
                {active && <b />}
              </Link>
            );
          })}
        </nav>

        <div className="club-sidebar-note">
          <span>✦</span>
          <p>
            Chơi vui, minh bạch
            <br />
            và cùng nhau tiến bộ.
          </p>
        </div>

        <div className="club-profile">
          {user ? (
            <>
              <Avatar
                size="sm"
                name={user.name}
                classNames={{
                  base: 'bg-[#EFEAE0] text-[#24282D] border border-[#E0D9CD] font-bold text-xs',
                }}
              />
              <div className="overflow-hidden">
                <strong className="truncate max-w-[120px]">{user.name}</strong>
                <small>Chủ nhiệm CLB</small>
              </div>
              <Tooltip content="Đăng xuất" placement="top" closeDelay={0}>
                <Button
                  isIconOnly
                  size="sm"
                  variant="light"
                  onPress={handleLogout}
                  aria-label="Đăng xuất"
                  className="rounded-lg text-[#7E868F] hover:text-[#1A1D20] min-w-8 w-8 h-8"
                >
                  <LogOut size={16} />
                </Button>
              </Tooltip>
            </>
          ) : (
            <Link href="/login" className="club-login-link">
              <LogIn size={16} />
              <span>Đăng nhập để sử dụng đội</span>
            </Link>
          )}
        </div>
      </aside>

      {/* Desktop Topbar */}
      <header className="club-topbar">
        <div className="club-breadcrumb">
          <span>Đội cầu lông</span>
          <ChevronRight size={14} />
          <strong>{current?.label || 'Tổng quan'}</strong>
        </div>
        {user ? (
          <div className="club-online">
            <i />
            Dữ liệu đã đồng bộ
          </div>
        ) : (
          <Link href="/login" className="club-top-login">
            Đăng nhập
          </Link>
        )}
      </header>

      {/* Mobile Topbar */}
      <header className="club-mobilebar">
        <Link href="/" className="club-mobile-brand">
          🏸 <span>cầu.</span>
        </Link>
        <span className="font-semibold text-[#1A1D20]">{current?.label}</span>
      </header>

      {/* Mobile Bottom Navigation with Morph Pill */}
      <nav className="club-mobile-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = current?.href === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative ${active ? 'active' : ''}`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-nav-highlight"
                  className="absolute inset-0 bg-[#EBE5DA] rounded-xl -z-10"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                />
              )}
              <Icon size={19} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
