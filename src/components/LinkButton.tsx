'use client';

import React from 'react';
import Link from 'next/link';
import { Button } from '@heroui/react';
import { buttonClass } from './styles';

export function LinkButton({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <Button as={Link} href={href} disableRipple className={`${buttonClass} ${className ?? ''}`}>
      {children}
    </Button>
  );
}
