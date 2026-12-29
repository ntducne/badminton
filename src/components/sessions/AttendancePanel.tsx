'use client';

import React from 'react';
import { Button } from '@heroui/react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { flatButtonClass, iconSize, primaryButtonClass } from '@/components/styles';
import { DataRow, Panel, StatusBadge } from '@/components/ui';
import type { SessionCalculation, SessionParticipant } from '@/lib/types';

export function AttendanceStatus({ calculation }: { calculation: SessionCalculation | null }) {
  const needed = calculation?.neededGuests || 0;
  const Icon = needed > 0 ? AlertTriangle : CheckCircle2;

  return (
    <Panel flush>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3.5 py-2.5">
        <div className="flex min-w-0 items-start gap-2.5">
          <Icon size={iconSize} className={`mt-0.5 shrink-0 ${needed > 0 ? 'text-warning' : 'text-success'}`} />
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-snug">Tình trạng sân: {calculation?.playerStatusText}</p>
            <p className="mt-0.5 text-xs leading-snug text-muted tabular-nums">
              Hiện có {calculation?.activeCount} người ({calculation?.attendingMembers} thành viên,{' '}
              {calculation?.existingGuests} khách giao lưu)
            </p>
          </div>
        </div>
        {needed > 0 && <StatusBadge tone="warning" className="tabular-nums">Cần {needed} guest</StatusBadge>}
      </div>
    </Panel>
  );
}

export function AttendancePanel({ participants, userId, isAdmin, isMutable, onAttendance }: {
  participants: SessionParticipant[];
  userId?: string;
  isAdmin: boolean;
  isMutable: boolean;
  onAttendance: (participantId: string, status: 'ATTENDING' | 'ABSENT') => void;
}) {
  const members = participants.filter((participant) => !participant.isGuest);

  return (
    <Panel
      flush
      title={`Thành viên cố định (${members.length})`}
      actions={<span className="text-xs text-muted">Deadline báo nghỉ: trước 6 tiếng</span>}
    >
      {members.length === 0 ? (
        <p className="px-3.5 py-3 text-sm text-muted">Chưa có thành viên cố định nào trong danh sách.</p>
      ) : (
        <div className="divide-y divide-line">
          {members.map((person) => {
            const isAttending = person.attendanceStatus === 'ATTENDING';
            const isSelf = person.userId === userId;
            const canEdit = (isAdmin || isSelf) && isMutable;
            return (
              <DataRow
                key={person.id}
                title={
                  <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span className="min-w-0">{person.userName}</span>
                    {isSelf && <StatusBadge tone="accent">Bạn</StatusBadge>}
                  </span>
                }
                subtitle={
                  <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                    {person.userPhone && <span className="whitespace-nowrap">{person.userPhone}</span>}
                    {isAttending && <StatusBadge tone="success">Đi đánh</StatusBadge>}
                    {person.attendanceStatus === 'ABSENT_VALID' && <StatusBadge tone="neutral">Nghỉ (-6h, trừ tiền)</StatusBadge>}
                    {person.attendanceStatus === 'ABSENT_LATE' && <StatusBadge tone="danger">Nghỉ muộn (mất tiền)</StatusBadge>}
                  </span>
                }
                trailing={canEdit && (
                  <Button
                    onPress={() => onAttendance(person.id, isAttending ? 'ABSENT' : 'ATTENDING')}
                    className={isAttending ? flatButtonClass : primaryButtonClass}
                  >
                    {isAttending ? 'Báo nghỉ' : 'Báo đi'}
                  </Button>
                )}
              />
            );
          })}
        </div>
      )}
    </Panel>
  );
}
