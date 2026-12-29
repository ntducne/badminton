'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Avatar, Button, Skeleton, Tooltip } from '@heroui/react';
import {
  Feather,
  Home,
  CalendarRange,
  CalendarDays,
  Package,
  Users,
  Wallet,
  LogOut,
  ChevronRight,
  ScrollText,
  KeyRound,
} from 'lucide-react';
import { AuthSessionUser } from '@/lib/auth';
import { LABELS } from '@/lib/labels';
import { isManager } from '@/lib/policy';
import { ThemeToggle } from './ThemeToggle';
import { controlSizeClass, iconSize, primaryButtonClass, quietIconButtonClass } from './styles';

interface NavbarProps {
  user: AuthSessionUser | null;
}

let lastKnownUser: AuthSessionUser | null | undefined;

export function Navbar({ user: pageUser }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sessionUser, setSessionUser] = useState(lastKnownUser);
  const user = pageUser ?? sessionUser;

  useEffect(() => {
    if (pageUser) {
      lastKnownUser = pageUser;
      return;
    }
    let active = true;
    fetch('/api/auth/me')
      .then((response) => response.json())
      .then((data) => {
        lastKnownUser = data.user ?? null;
        if (active) setSessionUser(lastKnownUser);
      })
      .catch(() => {
        if (active) setSessionUser(null);
      });
    return () => {
      active = false;
    };
  }, [pageUser]);

  const canManage = user ? isManager(user) : false;
  const navItems = [
    { label: 'Tổng quan', href: '/', icon: Home },
    { label: LABELS.quarter, href: '/quarters', icon: CalendarRange },
    { label: 'Buổi đánh', href: '/sessions', icon: CalendarDays },
    { label: 'Kho cầu', href: '/shuttlecock', icon: Package },
    { label: 'Thành viên', href: '/members', icon: Users },
    { label: 'Quỹ chung', href: '/treasury', icon: Wallet },
    ...(canManage ? [{ label: 'Audit', href: '/audit', icon: ScrollText }] : []),
  ];

  const current = navItems.find(
    (item) => pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href))
  );

  const currentLabel = current?.label ?? (pathname === '/account/password' ? LABELS.changePassword : undefined);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    lastKnownUser = undefined;
    router.push('/login');
    router.refresh();
  };

  return (
    <div data-club-shell="" className="contents">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[var(--sidebar-width)] flex-col bg-surface px-2 md:flex lg:px-3">
        <Link href="/" className="mx-1 flex h-14 shrink-0 items-center justify-center gap-2 rounded-lg text-lg font-bold tracking-tight text-ink lg:justify-start lg:px-2">
          <Feather size={iconSize} />
          <span>cầu.</span>
        </Link>

        <span className="mx-1 mt-4 mb-1 text-center text-[10px] font-semibold leading-tight text-muted lg:mx-3 lg:mb-2 lg:mt-5 lg:text-left lg:text-xs">QUẢN LÝ ĐỘI</span>

        <nav className="mb-3 mt-2 flex min-h-0 flex-col gap-1 overflow-y-auto p-0.5 lg:mt-0">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = current?.href === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 py-1 text-center text-[11px] leading-tight focus-visible:outline-offset-[-2px] lg:min-h-9 lg:flex-row lg:justify-start lg:gap-2.5 lg:px-2.5 lg:text-sm ${active ? 'bg-accent-soft font-semibold text-accent' : 'font-medium text-muted hover:bg-subtle hover:text-ink'}`}
              >
                <Icon size={iconSize} className="shrink-0" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-line bg-surface px-3 md:fixed md:inset-x-0 md:left-[var(--sidebar-width)] md:px-5 xl:px-7">
        <Link href="/" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg text-lg font-bold tracking-tight text-ink md:hidden">
          <Feather size={iconSize} />
          <span>cầu.</span>
        </Link>
        <div className="hidden min-w-0 items-center gap-2 text-sm text-muted md:flex">
          <span className="shrink-0">Đội cầu lông</span>
          <ChevronRight size={14} className="shrink-0" />
          <strong className="truncate font-semibold text-ink">{currentLabel || 'Tổng quan'}</strong>
        </div>
        <div className="flex min-w-0 items-center gap-1 md:gap-2">
          <span className="truncate text-sm font-semibold text-ink md:hidden">{currentLabel}</span>
          <ThemeToggle />
          {user ? (
            <div className="flex min-w-0 items-center md:gap-2 md:border-l md:border-line md:pl-2">
              <Avatar
                size="sm"
                name={user.name}
                classNames={{ base: 'hidden shrink-0 bg-subtle text-xs font-semibold text-ink md:flex' }}
              />
              <div className="hidden min-w-0 max-w-48 md:block">
                <strong className="block truncate text-sm font-semibold leading-tight">{user.name}</strong>
                <small className="block truncate text-xs text-muted">{user.role === 'OWNER' ? 'Chủ nhiệm CLB' : user.role === 'ADMIN' ? LABELS.admin : 'Thành viên'}</small>
              </div>
              <div className="flex shrink-0">
                <Tooltip content={LABELS.changePassword} placement="bottom" closeDelay={0}>
                  <Button
                    as={Link}
                    href="/account/password"
                    isIconOnly
                    size="sm"
                    variant="light"
                    aria-label={LABELS.changePassword}
                    className={quietIconButtonClass}
                  >
                    <KeyRound size={iconSize} />
                  </Button>
                </Tooltip>
                <Tooltip content="Đăng xuất" placement="bottom" closeDelay={0}>
                  <Button
                    isIconOnly
                    size="sm"
                    variant="light"
                    onPress={handleLogout}
                    aria-label="Đăng xuất"
                    className={quietIconButtonClass}
                  >
                    <LogOut size={iconSize} />
                  </Button>
                </Tooltip>
              </div>
            </div>
          ) : user === undefined ? (
            <Skeleton className={`hidden w-36 rounded-lg bg-subtle md:block ${controlSizeClass}`} />
          ) : (
            <Button as={Link} href="/login" className={`hidden md:inline-flex ${primaryButtonClass}`}>
              Đăng nhập
            </Button>
          )}
        </div>
      </header>

      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-surface px-1 pt-1 pb-[max(4px,env(safe-area-inset-bottom))] md:hidden">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = current?.href === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-start gap-0.5 rounded-lg px-0.5 py-1 text-center text-[11px] leading-tight focus-visible:outline-offset-[-2px] ${active ? 'font-semibold text-accent' : 'font-medium text-muted hover:bg-subtle hover:text-ink'}`}
            >
              <span className={`grid h-6 w-8 shrink-0 place-items-center rounded-lg ${active ? 'bg-accent-soft' : ''}`}>
                <Icon size={iconSize} />
              </span>
              <span className="max-w-full">{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
