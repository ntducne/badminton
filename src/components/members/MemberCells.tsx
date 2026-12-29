'use client';

import React from 'react';
import Link from 'next/link';
import { Button, Tooltip } from '@heroui/react';
import { ArrowDownRight, ArrowUpRight, CheckCircle2, Pencil, Trash2 } from 'lucide-react';
import { StatusBadge } from '@/components/ui';
import { iconButtonClass, iconSize, quietIconButtonClass } from '@/components/styles';
import { formatMoney, formatMoneyShort } from '@/lib/calculations';
import type { MemberReport } from '@/lib/types';

export function MemberName({ member, isSelf }: { member: MemberReport; isSelf: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
      <span className="min-w-0 text-sm font-semibold text-ink [overflow-wrap:anywhere]">{member.name}</span>
      {isSelf && <StatusBadge tone="accent">Bạn</StatusBadge>}
      <StatusBadge tone="neutral" className="capitalize">
        {member.role.toLowerCase()}
      </StatusBadge>
    </div>
  );
}

export function MemberBank({ member }: { member: MemberReport }) {
  if (!member.bankAccount) return null;
  return (
    <span className="mt-0.5 block text-xs leading-snug text-muted tabular-nums [overflow-wrap:anywhere]">
      Ngân hàng: {member.bankName || 'STK'} • {member.bankAccount}
    </span>
  );
}

export function MemberRefund({ member }: { member: MemberReport }) {
  if (!(member.estimatedQuarterRefund > 0)) return null;
  return (
    <span className="text-muted font-medium block">
      Hoàn {formatMoneyShort(member.estimatedQuarterRefund)}
    </span>
  );
}

export function MemberBalance({ member, compact = false }: { member: MemberReport; compact?: boolean }) {
  if (member.netDebt === null) return null;
  const netDebt = member.netDebt ?? 0;
  const amountClass = compact ? 'text-sm font-semibold tabular-nums' : 'text-base font-semibold tabular-nums';
  const wrapperClass = 'inline-flex flex-wrap items-baseline justify-end gap-x-1 gap-y-0.5';

  if (netDebt > 0) {
    return (
      <span className={`${wrapperClass} text-danger`}>
        <ArrowUpRight size={iconSize} className="shrink-0 self-center" />
        <span className="text-xs font-medium">Cần nộp:</span>
        <span className={amountClass}>{formatMoney(netDebt)}</span>
      </span>
    );
  }
  if (netDebt < 0) {
    return (
      <span className={`${wrapperClass} text-success`}>
        <ArrowDownRight size={iconSize} className="shrink-0 self-center" />
        <span className="text-xs font-medium">Nhóm nợ lại:</span>
        <span className={amountClass}>{formatMoney(Math.abs(netDebt))}</span>
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium text-muted ${compact ? 'text-xs' : 'text-sm'}`}>
      <CheckCircle2 size={iconSize} className="text-success shrink-0" />
      <span>Đã hoàn tất</span>
    </span>
  );
}

export function MemberActions({ editHref, onDelete }: { editHref: string; onDelete: () => void }) {
  return (
    <div className="flex items-center gap-1 shrink-0">
      <Tooltip
        content="Sửa thông tin"
        closeDelay={0}
        classNames={{ content: 'bg-strong text-on-strong text-xs font-medium rounded-lg' }}
      >
        <Button
          isIconOnly
          size="sm"
          variant="light"
          as={Link}
          href={editHref}
          className={quietIconButtonClass}
          aria-label="Sửa thông tin"
        >
          <Pencil size={iconSize} />
        </Button>
      </Tooltip>
      <Tooltip
        content="Xóa khỏi quý"
        closeDelay={0}
        classNames={{ content: 'bg-danger text-on-danger text-xs font-medium rounded-lg' }}
      >
        <Button
          isIconOnly
          size="sm"
          variant="flat"
          onPress={onDelete}
          className={`${iconButtonClass} bg-danger-soft text-danger`}
          aria-label="Xóa khỏi quý"
        >
          <Trash2 size={iconSize} />
        </Button>
      </Tooltip>
    </div>
  );
}
