import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { LinkButton } from '@/components/LinkButton';
import { LABELS } from '@/lib/labels';
import { iconSize, quietButtonClass } from './styles';

export function BackButton({ href, children = LABELS.backToList }: { href: string; children?: React.ReactNode }) {
  return (
    <LinkButton
      href={href}
      className={`${quietButtonClass} -ml-2 w-fit px-2`}
    >
      <ArrowLeft size={iconSize} />
      {children}
    </LinkButton>
  );
}
