'use client';

import React, { useSyncExternalStore } from 'react';
import { useTheme } from 'next-themes';
import { Button, Tooltip } from '@heroui/react';
import { Sun, Moon } from 'lucide-react';
import { iconSize, quietIconButtonClass } from './styles';

const emptySubscribe = () => () => {};

interface ThemeToggleProps {
  size?: 'sm' | 'md';
  variant?: 'light' | 'flat' | 'bordered';
  className?: string;
}

export function ThemeToggle({ size = 'sm', variant = 'light', className = '' }: ThemeToggleProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const { resolvedTheme, setTheme } = useTheme();

  if (!mounted) {
    return (
      <Button
        isIconOnly
        size={size}
        variant={variant}
        className={`${quietIconButtonClass} ${className}`}
        aria-label="Chuyển chế độ giao diện"
      >
        <Sun size={iconSize} />
      </Button>
    );
  }

  const isDark = resolvedTheme === 'dark';

  const toggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  return (
    <Tooltip
      content={isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
      placement="bottom"
      closeDelay={0}
    >
      <Button
        isIconOnly
        size={size}
        variant={variant}
        onPress={toggleTheme}
        className={`${quietIconButtonClass} ${className}`}
        aria-label={isDark ? 'Giao diện Tối (nhấn để đổi sáng)' : 'Giao diện Sáng (nhấn để đổi tối)'}
      >
        {isDark ? <Moon size={iconSize} /> : <Sun size={iconSize} />}
      </Button>
    </Tooltip>
  );
}
