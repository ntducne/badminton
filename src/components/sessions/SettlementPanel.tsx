import React from 'react';
import Link from 'next/link';
import { Button } from '@heroui/react';
import { QrCode } from 'lucide-react';
import { DataTable, type DataColumn } from '@/components/DataTable';
import { iconButtonClass, iconSize } from '@/components/styles';
import { DataRow, Panel, StatusBadge } from '@/components/ui';
import { formatMoney } from '@/lib/calculations';
import type { Session, SessionParticipant } from '@/lib/types';

function participantName(person: SessionParticipant) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm font-semibold [overflow-wrap:anywhere]">
      <span className="min-w-0">{person.userName}</span>
      <StatusBadge tone={person.isGuest ? 'warning' : 'neutral'}>{person.isGuest ? 'Guest' : 'Cố định'}</StatusBadge>
    </span>
  );
}

function participantDetail(person: SessionParticipant) {
  return (
    <span className="block text-xs leading-snug text-muted tabular-nums [overflow-wrap:anywhere]">
      {person.attendanceStatus === 'ATTENDING' ? (
        <>
          {person.isGuest ? 'Sân + Cầu + Nước + Phụ thu' : 'Cầu + Nước'}
          {person.totalAdvanced > 0 && ` • Đã ứng: ${formatMoney(person.totalAdvanced)}`}
        </>
      ) : (
        <>Nghỉ ({person.attendanceStatus === 'ABSENT_VALID' ? 'Có phép -6h' : 'Muộn'})</>
      )}
    </span>
  );
}

function Amount({ person }: { person: SessionParticipant }) {
  const needsToPay = person.debtAmount > 0;
  const isOverpaid = person.netSettlement < 0;
  const tone = needsToPay ? 'text-danger' : isOverpaid ? 'text-success' : 'text-muted';
  return (
    <div className="whitespace-nowrap text-right tabular-nums">
      <p className={`text-sm font-semibold ${needsToPay || isOverpaid ? tone : 'text-ink'}`}>
        {needsToPay ? formatMoney(person.debtAmount) : isOverpaid ? formatMoney(Math.abs(person.netSettlement)) : '0 ₫'}
      </p>
      <p className={`text-xs font-medium ${tone}`}>
        {needsToPay ? 'Cần nộp' : isOverpaid ? 'Nhóm hoàn lại' : 'Đã xong'}
      </p>
    </div>
  );
}

export function SettlementPanel({ session, isAdmin, userId, qrHref }: {
  session: Session;
  isAdmin: boolean;
  userId?: string;
  qrHref: (participant: SessionParticipant) => string;
}) {
  const title = `Bảng Quyết Toán Buổi ${session.sessionCode}`;
  const amount = (person: SessionParticipant) => (isAdmin || person.userId === userId) && <Amount person={person} />;
  const qr = (person: SessionParticipant) => person.debtAmount > 0 && (
    <Button
      isIconOnly
      variant="flat"
      as={Link}
      href={`${qrHref(person)}&tab=settlement`}
      className={`${iconButtonClass} bg-accent-soft text-accent`}
      title="Xem VietQR"
    >
      <QrCode size={iconSize} />
    </Button>
  );
  const columns: DataColumn<SessionParticipant>[] = [
    { key: 'person', label: title, render: participantName },
    { key: 'detail', label: '', render: participantDetail },
    { key: 'amount', label: 'Cần nộp', align: 'end', render: amount },
    { key: 'qr', label: 'Xem VietQR', align: 'end', className: 'w-px', render: qr },
  ];

  return (
    <Panel flush title={title}>
      <p className="border-b border-line px-3.5 py-2.5 text-xs leading-snug text-muted">
        Làm tròn lên 1,000đ, khách giao lưu nộp đủ, thành viên cố định bù trừ khoản ứng
      </p>
      {session.participants.length === 0 ? (
        <p className="px-3.5 py-3 text-sm text-muted">Chưa có người tham gia để lập bảng quyết toán.</p>
      ) : (
        <div className="[&_thead]:sr-only">
          <DataTable embedded label={title} columns={columns} rows={session.participants} rowKey={(person) => person.id}>
            {(people) => (
              <div className="divide-y divide-line">
                {people.map((person) => (
                  <DataRow
                    key={person.id}
                    title={participantName(person)}
                    subtitle={participantDetail(person)}
                    trailing={<div className="flex items-center gap-2">{amount(person)}{qr(person)}</div>}
                  />
                ))}
              </div>
            )}
          </DataTable>
        </div>
      )}
    </Panel>
  );
}
