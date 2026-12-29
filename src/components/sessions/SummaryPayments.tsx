import React from 'react';
import { CheckCircle2, QrCode } from 'lucide-react';
import { DataTable, type DataColumn } from '@/components/DataTable';
import { LinkButton } from '@/components/LinkButton';
import { flatButtonClass, iconSize, primaryButtonClass } from '@/components/styles';
import { Panel } from '@/components/ui';
import { LABELS } from '@/lib/labels';
import { thousands, working, type SummaryGroup } from './summary-format';

function Payer({ group }: { group: SummaryGroup }) {
  const others = group.members.filter((member) => member.participantId !== group.payerParticipantId);
  return (
    <div className="min-w-0 text-xs leading-snug text-muted [overflow-wrap:anywhere]">
      <p className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-ink">
        {group.status === 'PAID' && <CheckCircle2 size={iconSize} className="shrink-0 text-success" />}
        <span className="min-w-0">{group.payerName}</span>
      </p>
      {others.length > 0 && <p>{LABELS.paidForOthers}: {others.map((member) => member.userName).join(', ')}</p>}
    </div>
  );
}

function Breakdown({ group }: { group: SummaryGroup }) {
  return (
    <div className="min-w-0 text-xs leading-snug text-muted tabular-nums [overflow-wrap:anywhere]">
      {group.members.map((member) => {
        const text = working(member, group.status === 'PAID');
        return text && (
          <p key={member.participantId}>
            {group.members.length > 1 ? `${member.userName}: ${text}` : text}
          </p>
        );
      })}
    </div>
  );
}

function GroupAmount({ group }: { group: SummaryGroup }) {
  const paid = group.status === 'PAID';
  return (
    <span className={`whitespace-nowrap text-right text-base font-semibold tabular-nums ${paid ? 'text-ink' : 'text-danger'}`}>
      {thousands(paid ? group.total : group.outstandingAmount)}
    </span>
  );
}

function PaymentActions({ id, group, canCollect }: { id: string; group: SummaryGroup; canCollect: boolean }) {
  if (group.outstandingAmount <= 0) return null;

  const payer = encodeURIComponent(group.payerParticipantId);
  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      <LinkButton href={`/sessions/${id}/qr?payerParticipantId=${payer}`} className={flatButtonClass}>
        <QrCode size={iconSize} />
        Mã QR
      </LinkButton>
      {canCollect && group.payments.length > 0 && (
        <LinkButton href={`/sessions/${id}/collect/${payer}`} className={primaryButtonClass}>
          {LABELS.paid}
        </LinkButton>
      )}
    </div>
  );
}

export function SummaryPayments({ id, groups, paid = false, canCollect }: {
  id: string;
  groups: SummaryGroup[];
  paid?: boolean;
  canCollect: boolean;
}) {
  if (!groups.length) return null;

  const title = paid ? LABELS.paid : LABELS.unpaid;
  const columns: DataColumn<SummaryGroup>[] = [
    { key: 'payer', label: title, className: 'w-[34%]', render: (group) => <Payer group={group} /> },
    { key: 'detail', label: '', render: (group) => <Breakdown group={group} /> },
    { key: 'amount', label: paid ? LABELS.paid : LABELS.outstanding, align: 'end', className: 'w-px', render: (group) => <GroupAmount group={group} /> },
    ...(groups.some((group) => group.outstandingAmount > 0) ? [{
      key: 'actions',
      label: 'Mã QR',
      align: 'end' as const,
      className: canCollect ? 'w-52' : 'w-28',
      render: (group: SummaryGroup) => <PaymentActions id={id} group={group} canCollect={canCollect} />,
    }] : []),
  ];

  return (
    <Panel flush title={title}>
      <div className="[&_thead]:sr-only">
        <DataTable embedded label={title} columns={columns} rows={groups} rowKey={(group) => group.payerParticipantId}>
          {(visible) => (
            <div className="divide-y divide-line">
              {visible.map((group) => (
                <div key={group.payerParticipantId} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1.5 px-3.5 py-2.5">
                  <div className="min-w-0 space-y-0.5">
                    <Payer group={group} />
                    <Breakdown group={group} />
                  </div>
                  <GroupAmount group={group} />
                  {group.outstandingAmount > 0 && (
                    <div className="col-span-2">
                      <PaymentActions id={id} group={group} canCollect={canCollect} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </DataTable>
      </div>
    </Panel>
  );
}
