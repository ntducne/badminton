'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { addToast } from '@heroui/react';
import { useConfirm } from '@/components/confirm';
import {
  MorphFilterTabs,
  MorphTabItem,
} from '@/components/motion';
import { MembersSkeleton, QuarterMembersSkeleton } from '@/components/skeletons';
import { SearchInput } from '@/components/SearchInput';
import { iconSize, memberRowClass, memberRowGridClass, primaryButtonClass } from '@/components/styles';
import { PageHeader, Panel, SectionHeader, StatusBadge, EmptyState, Alert } from '@/components/ui';
import { formatMoney } from '@/lib/calculations';
import type { AuthSessionUser } from '@/lib/auth';
import type { MemberReport } from '@/lib/types';
import { LinkButton } from '@/components/LinkButton';
import { DataTable, type DataColumn } from '@/components/DataTable';
import { MemberActions, MemberBalance, MemberBank, MemberName, MemberRefund } from '@/components/members/MemberCells';
import { LABELS } from '@/lib/labels';
import { getErrorMessage } from '@/lib/errors';
import {
  AlertCircle,
  Users,
  UserPlus,
} from 'lucide-react';

type MemberFilter = 'ALL' | 'PAID' | 'DEBT';

export function QuarterMembersPanel({ user: currentUser, quarterId: ownQuarterId, canEdit = false, onChange }: {
  user: AuthSessionUser;
  quarterId?: string;
  canEdit?: boolean;
  onChange?: () => Promise<void>;
}) {
  const [members, setMembers] = useState<MemberReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [quarterName, setQuarterName] = useState('Quý hiện tại');
  const [quarterId, setQuarterId] = useState('');

  // Filter & Search states
  const [filter, setFilter] = useState<MemberFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const confirm = useConfirm();

  const loadData = useCallback(async () => {
    try {
      const membersRes = await fetch(`/api/members${ownQuarterId ? `?quarterId=${encodeURIComponent(ownQuarterId)}` : ''}`);
      const memberData = await membersRes.json();
      if (!membersRes.ok) throw new Error(memberData.error || 'Không thể tải danh sách thành viên');
      setMembers(memberData.members || []);
      setQuarterName(memberData.quarterName || 'Quý hiện tại');
      setQuarterId(memberData.quarterId || '');
      setError('');
    } catch (reason: unknown) {
      setError(getErrorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, [ownQuarterId]);

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadData(), 0);
    return () => window.clearTimeout(timeout);
  }, [loadData]);

  const embedded = Boolean(ownQuarterId);
  const formHref = (id: string) => `/quarters/${ownQuarterId}/members/${id}`;
  const noQuarter = !loading && !error && !quarterId;

  const isSelfMember = (m: MemberReport) => {
    if (m.userId && m.userId === currentUser.id) return true;
    if (m.phone && m.phone === currentUser.phone) return true;
    return false;
  };

  const handleDeleteMember = async (m: MemberReport) => {
    if (isSelfMember(m)) {
      addToast({ title: 'Tài khoản đang đăng nhập không thể xóa chính nó', color: 'danger' });
      return;
    }
    const { confirmed } = await confirm({
      message: `Xác nhận xóa thành viên "${m.name}"${m.phone ? ` (${m.phone})` : ''} khỏi quý?`,
      tone: 'danger',
    });
    if (!confirmed) return;
    try {
      const res = await fetch(`/api/members/${m.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể xóa thành viên');
      await Promise.all([loadData(), onChange?.()]);
    } catch (err: unknown) {
      addToast({ title: getErrorMessage(err), color: 'danger' });
    }
  };

  // Filter Tabs Configuration
  const filterTabs: MorphTabItem<MemberFilter>[] = useMemo(() => {
    const paidCount = members.filter((m) => (m.netDebt ?? 0) <= 0).length;
    const debtCount = members.filter((m) => (m.netDebt ?? 0) > 0).length;
    return [
      { id: 'ALL', label: 'Tất cả', count: members.length },
      { id: 'PAID', label: 'Đã đóng đủ', count: paidCount },
      { id: 'DEBT', label: 'Còn nợ phí', count: debtCount },
    ];
  }, [members]);

  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      const netDebt = m.netDebt ?? 0;
      if (filter === 'PAID' && netDebt > 0) return false;
      if (filter === 'DEBT' && netDebt <= 0) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = m.name?.toLowerCase().includes(q);
        const matchPhone = m.phone?.includes(q);
        return matchName || matchPhone;
      }
      return true;
    });
  }, [members, filter, searchQuery]);

  const moneyClass = 'tabular-nums whitespace-nowrap';
  const moneyCell = (m: MemberReport, value: number | null | undefined) =>
    m.netDebt === null ? null : formatMoney(value ?? 0);

  const personColumns: DataColumn<MemberReport>[] = [
    {
      key: 'name',
      label: LABELS.name,
      className: '[overflow-wrap:anywhere]',
      render: (m) => (
        <div className="min-w-30">
          <MemberName member={m} isSelf={isSelfMember(m)} />
          <MemberBank member={m} />
        </div>
      ),
    },
    { key: 'phone', label: LABELS.phone, className: moneyClass, render: (m) => (m.netDebt === null ? null : m.phone) },
  ];

  const memberColumns: DataColumn<MemberReport>[] = noQuarter ? [
    ...personColumns,
    {
      key: 'gender',
      label: LABELS.gender,
      render: (m) => (m.gender ? (m.gender === 'MALE' ? LABELS.male : LABELS.female) : null),
    },
  ] : [
    ...personColumns,
    { key: 'fixedCourtFee', label: LABELS.quarterCourtFee, align: 'end', className: moneyClass, render: (m) => moneyCell(m, m.fixedCourtFee) },
    { key: 'paidCourtFee', label: LABELS.feePaid, align: 'end', className: moneyClass, render: (m) => moneyCell(m, m.paidCourtFee) },
    {
      key: 'attended',
      label: LABELS.attended,
      align: 'end',
      className: moneyClass,
      render: (m) => <span className="font-semibold text-success">{LABELS.sessionCount(m.attendedCount)}</span>,
    },
    {
      key: 'absentValid',
      label: LABELS.absentValid,
      align: 'end',
      className: moneyClass,
      render: (m) => (
        <>
          <span className="font-semibold">{LABELS.sessionCount(m.absentValidCount)}</span>
          <span className="block text-xs">
            <MemberRefund member={m} />
          </span>
        </>
      ),
    },
    {
      key: 'absentLate',
      label: LABELS.absentLate,
      align: 'end',
      className: moneyClass,
      render: (m) => <span className="font-semibold text-danger">{LABELS.sessionCount(m.absentLateCount)}</span>,
    },
    { key: 'sessionDebt', label: LABELS.sessionDebt, align: 'end', className: moneyClass, render: (m) => moneyCell(m, m.totalSessionDebt) },
    {
      key: 'advanced',
      label: LABELS.advanced,
      align: 'end',
      className: moneyClass,
      render: (m) => (m.netDebt === null ? null : `+${formatMoney(m.totalAdvanced ?? 0)}`),
    },
    {
      key: 'remaining',
      label: LABELS.remaining,
      align: 'end',
      className: 'tabular-nums',
      render: (m) => <MemberBalance member={m} compact />,
    },
    ...(canEdit
      ? [{
          key: 'actions',
          label: '',
          align: 'end' as const,
          render: (m: MemberReport) => (isSelfMember(m) ? null : (
            <div className="flex justify-end">
              <MemberActions editHref={formHref(m.id)} onDelete={() => handleDeleteMember(m)} />
            </div>
          )),
        }]
      : []),
  ];

  if (loading) return embedded ? <QuarterMembersSkeleton canEdit={canEdit} /> : <MembersSkeleton />;

  const search = <SearchInput placeholder="Tìm theo tên, SĐT..." value={searchQuery} onChange={setSearchQuery} />;

  return (
    <>
      {/* Header with Title and Action */}
      {embedded ? (
        <SectionHeader title="Thành Viên & Công Nợ">
          {members.length > 0 && (
            <>
              <MorphFilterTabs<MemberFilter>
                tabs={filterTabs}
                activeTab={filter}
                onTabChange={setFilter}
                layoutId="members-filter-pill"
              />
              {search}
              {canEdit && (
                <LinkButton href={formHref('new')} className={primaryButtonClass}>
                  <UserPlus size={iconSize} />
                  Thêm thành viên
                </LinkButton>
              )}
            </>
          )}
        </SectionHeader>
      ) : (
        <PageHeader
          title="Thành Viên & Công Nợ"
          badge={noQuarter ? undefined : <StatusBadge tone="neutral">{quarterName}</StatusBadge>}
          description={noQuarter ? undefined : 'Quản lý thành viên cố định, theo dõi tỷ lệ tham gia, tiền đóng sân quý và công nợ'}
          toolbar={members.length > 0 ? search : undefined}
        />
      )}

      {/* Members List */}
      <div className="min-w-0 space-y-2.5">
        {error && (
          <Alert tone="danger">
            <AlertCircle size={iconSize} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </Alert>
        )}

        {!loading && !error && filteredMembers.length > 0 && (
          <DataTable
            label="Thành Viên & Công Nợ"
            columns={memberColumns}
            rows={filteredMembers}
            rowKey={(m) => m.id}
            rowClassName={(m) => (isSelfMember(m) ? 'bg-accent-soft/60' : undefined)}
            minWidth={noQuarter ? undefined : 1440}
          >
            {(visible) => (
              <Panel flush>
                <div className="divide-y divide-line">
                  {visible.map((m) => {
                    const isSelf = isSelfMember(m);
                    const isRedacted = m.netDebt === null;

                    return (
                      <div key={m.id} className={`${memberRowClass} ${isSelf ? 'bg-accent-soft/60' : ''}`}>
                        <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
                          <div className="flex min-w-0 flex-1 basis-40 items-start gap-2">
                            <div
                              className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sm font-semibold ${isSelf ? 'bg-accent-soft text-accent' : 'bg-subtle text-ink'}`}
                            >
                              {m.name.slice(0, 1)}
                            </div>
                            <div className="min-w-0 flex-1">
                              <MemberName member={m} isSelf={isSelf} />
                              <span className="mt-0.5 block text-xs leading-snug text-muted tabular-nums [overflow-wrap:anywhere]">
                                {!isRedacted && (
                                  <>
                                    {m.phone}
                                    {noQuarter && m.gender && ` • ${m.gender === 'MALE' ? LABELS.male : LABELS.female}`}
                                    {!noQuarter && <> • Tiền sân quý: <strong className="font-semibold text-ink">{formatMoney(m.fixedCourtFee)}</strong> (Đã nộp: {formatMoney(m.paidCourtFee)})</>}
                                  </>
                                )}
                              </span>
                              <MemberBank member={m} />
                            </div>
                          </div>

                          {!noQuarter && (
                            <div className="ml-auto min-w-0 text-right">
                              <MemberBalance member={m} />
                            </div>
                          )}
                        </div>

                        {!noQuarter && (
                          <div className="flex min-w-0 flex-wrap items-end justify-between gap-x-3 gap-y-1.5 sm:pl-10">
                            <div className="grid min-w-0 flex-1 basis-64 gap-y-2 lg:grid-cols-2 lg:gap-x-4">
                              <dl className={memberRowGridClass}>
                                <div>
                                  <dt className="text-muted">Tham gia</dt>
                                  <dd className="font-semibold text-success">{m.attendedCount} buổi</dd>
                                </div>
                                <div>
                                  <dt className="text-muted">Nghỉ hợp lệ</dt>
                                  <dd className="font-semibold text-ink">
                                    {m.absentValidCount} buổi
                                    <MemberRefund member={m} />
                                  </dd>
                                </div>
                                <div>
                                  <dt className="text-muted">Nghỉ muộn</dt>
                                  <dd className="font-semibold text-danger">{m.absentLateCount} buổi</dd>
                                </div>
                              </dl>

                              {!isRedacted && (
                                <dl className={memberRowGridClass}>
                                  <div>
                                    <dt className="text-muted">Nghĩa vụ sân thực tế</dt>
                                    <dd className="font-semibold text-ink">{formatMoney(m.actualQuarterObligation ?? 0)}</dd>
                                  </div>
                                  <div>
                                    <dt className="text-muted">Nợ các buổi</dt>
                                    <dd className="font-semibold text-ink">{formatMoney(m.totalSessionDebt ?? 0)}</dd>
                                  </div>
                                  <div>
                                    <dt className="text-muted">Đã ứng cho nhóm</dt>
                                    <dd className="font-semibold text-ink">+{formatMoney(m.totalAdvanced ?? 0)}</dd>
                                  </div>
                                </dl>
                              )}
                            </div>
                            {canEdit && !isSelf && (
                              <div className="ml-auto">
                                <MemberActions editHref={formHref(m.id)} onDelete={() => handleDeleteMember(m)} />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Panel>
            )}
          </DataTable>
        )}

        {/* Giao diện trống (Empty state) */}
        {!loading && !error && quarterId && members.length === 0 && (
          <EmptyState
            icon={<Users size={iconSize} />}
            action={
              canEdit ? (
              <LinkButton
                href={formHref('new')}
                className={primaryButtonClass}
              >
                <UserPlus size={iconSize} />
                <span>Thêm thành viên đầu tiên</span>
              </LinkButton>
              ) : undefined
            }
          >
            <h3 className="font-semibold text-ink text-sm">Chưa có thành viên nào trong quý</h3>
            <p className="text-xs text-muted leading-relaxed">
              Thêm thành viên cố định để tự động điểm danh, phân bổ tiền sân quý và theo dõi công nợ từng buổi đánh.
            </p>
          </EmptyState>
        )}
      </div>
    </>
  );
}
