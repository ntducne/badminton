'use client';

import React from 'react';
import { LinkButton } from '@/components/LinkButton';
import { DataTable, type DataColumn } from '@/components/DataTable';
import { MorphFilterTabs, type MorphTabItem } from '@/components/motion';
import { flatButtonClass, primaryButtonClass } from '@/components/styles';
import { EmptyState, Panel, StatusBadge, SectionHeader } from '@/components/ui';
import { formatMoney } from '@/lib/calculations';
import { LABELS } from '@/lib/labels';
import type { PagedPayments } from '@/lib/pagination';
import type { Payment, Quarter } from '@/lib/types';
import { paymentStatusWord, type OnBehalfFilter, type PaymentFilter } from './money-format';
import { onBehalfTabs } from './onBehalfTabs';

export type PaymentWithOutstanding = Payment & { outstandingAmount: number; isOverdue?: boolean };
export type PaymentActionType = 'CONFIRM' | 'REFUND';

function DirectionBadge({ direction }: { direction: Payment['direction'] }) {
  return (
    <StatusBadge tone={direction === 'RECEIVABLE' ? 'danger' : 'warning'}>
      {direction === 'RECEIVABLE' ? 'CLB cần thu' : 'CLB cần hoàn'}
    </StatusBadge>
  );
}

function Outstanding({ payment }: { payment: PaymentWithOutstanding }) {
  return (
    <span
      className={
        payment.direction === 'RECEIVABLE'
          ? 'font-semibold text-danger text-sm tabular-nums block'
          : 'font-semibold text-ink text-sm tabular-nums block'
      }
    >
      {payment.outstandingAmount > 0 ? formatMoney(payment.outstandingAmount) : 'Đã đủ'}
    </span>
  );
}

function actionHref(payment: PaymentWithOutstanding, type: PaymentActionType) {
  return `/treasury/payments/${encodeURIComponent(payment.id)}?action=${type}`;
}

function PaymentActions({ payment }: { payment: PaymentWithOutstanding }) {
  return (
    <>
      {payment.outstandingAmount > 0 && (
        <LinkButton href={actionHref(payment, 'CONFIRM')} className={primaryButtonClass}>
          {payment.direction === 'RECEIVABLE' ? 'Xác nhận thu' : 'Xác nhận trả'}
        </LinkButton>
      )}

      {payment.direction === 'RECEIVABLE' && payment.paidAmount > payment.refundedAmount && (
        <LinkButton href={actionHref(payment, 'REFUND')} className={`${flatButtonClass} text-danger!`}>
          Hoàn tiền
        </LinkButton>
      )}
    </>
  );
}

export function DebtsPanel({
  payments, counts, pageInfo, onPageChange, loading, quarters, canManage, filter, onFilter, onBehalf, onOnBehalf,
}: {
  payments: PaymentWithOutstanding[];
  counts: PagedPayments['counts'];
  pageInfo: PagedPayments['pagination'];
  onPageChange: (page: number) => void;
  loading: boolean;
  quarters: Quarter[];
  canManage: boolean;
  filter: PaymentFilter;
  onFilter: (value: PaymentFilter) => void;
  onBehalf: OnBehalfFilter;
  onOnBehalf: (value: OnBehalfFilter) => void;
}) {
  const filterTabs: MorphTabItem<PaymentFilter>[] = [
    { id: 'ALL', label: 'Tất cả công nợ', count: counts.ALL },
    { id: 'RECEIVABLE', label: 'CLB cần thu', count: counts.RECEIVABLE },
    { id: 'PAYABLE', label: 'CLB cần hoàn', count: counts.PAYABLE },
  ];

  const quarterName = (payment: PaymentWithOutstanding) =>
    quarters.find((quarter) => quarter.id === payment.quarterId)?.name;

  const columns: DataColumn<PaymentWithOutstanding>[] = [
    {
      key: 'name',
      label: LABELS.name,
      className: '[overflow-wrap:anywhere]',
      render: (payment) => <span className="font-semibold">{payment.payerName}</span>,
    },
    {
      key: 'type',
      label: LABELS.type,
      className: 'whitespace-nowrap',
      render: (payment) => <DirectionBadge direction={payment.direction} />,
    },
    { key: 'quarter', label: LABELS.quarter, className: '[overflow-wrap:anywhere]', render: quarterName },
    {
      key: 'status',
      label: LABELS.status,
      render: (payment) => (
        <span className={payment.isOverdue ? 'text-danger font-medium' : 'text-muted'}>
          {[paymentStatusWord(payment.direction, payment.status), payment.isOverdue ? 'QUÁ HẠN' : '']
            .filter(Boolean).join(' • ')}
        </span>
      ),
    },
    {
      key: 'processed',
      label: LABELS.processed,
      align: 'end',
      className: 'tabular-nums whitespace-nowrap',
      render: (payment) => formatMoney(payment.paidAmount),
    },
    {
      key: 'outstanding',
      label: LABELS.outstanding,
      align: 'end',
      className: 'tabular-nums whitespace-nowrap',
      render: (payment) => <Outstanding payment={payment} />,
    },
  ];
  if (canManage) {
    columns.push({
      key: 'actions',
      label: '',
      align: 'end',
      render: (payment) => (
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <PaymentActions payment={payment} />
        </div>
      ),
    });
  }

  return (
    <section className="min-w-0 space-y-2.5">
      <SectionHeader title="Công nợ thành viên & khách" />
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {counts.ALL > 0 && (
          <MorphFilterTabs<PaymentFilter> tabs={filterTabs} activeTab={filter} onTabChange={onFilter} />
        )}
        <MorphFilterTabs<OnBehalfFilter> tabs={onBehalfTabs} activeTab={onBehalf} onTabChange={onOnBehalf} />
      </div>

      {payments.length > 0 ? (
        <DataTable
          label="Công nợ thành viên & khách"
          columns={columns}
          rows={payments}
          rowKey={(payment) => payment.id}
          pageInfo={pageInfo}
          onPageChange={onPageChange}
          loading={loading}
        >
          {(visible) => (
            <Panel flush>
              <div className="divide-y divide-line">
                {visible.map((payment) => (
                  <div key={payment.id} className="min-w-0 space-y-1.5 px-3.5 py-2.5">
                    <div className="flex min-w-0 items-start justify-between gap-x-3">
                      <span className="min-w-0 text-sm font-semibold [overflow-wrap:anywhere]">{payment.payerName}</span>
                      <div className="min-w-0 shrink-0 text-right">
                        <Outstanding payment={payment} />
                        <span className="block text-xs text-muted tabular-nums">
                          Đã xử lý {formatMoney(payment.paidAmount)}
                        </span>
                      </div>
                    </div>
                    <div className="flex min-w-0 flex-wrap items-end justify-between gap-x-3 gap-y-1.5">
                      <div className="min-w-0 space-y-1">
                        <DirectionBadge direction={payment.direction} />
                        <span className={`block text-xs leading-snug [overflow-wrap:anywhere] ${payment.isOverdue ? 'font-medium text-danger' : 'text-muted'}`}>
                          {[
                            paymentStatusWord(payment.direction, payment.status),
                            quarterName(payment),
                            payment.isOverdue ? 'QUÁ HẠN' : '',
                          ].filter(Boolean).join(' • ')}
                        </span>
                      </div>
                      {canManage && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <PaymentActions payment={payment} />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </DataTable>
      ) : !loading && (
        <EmptyState>Không có khoản công nợ nào trong mục này.</EmptyState>
      )}
    </section>
  );
}
