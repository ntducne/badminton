'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { LinkButton } from '@/components/LinkButton';
import { Navbar } from '@/components/Navbar';
import {
  MorphFilterTabs,
  MorphTabItem,
} from '@/components/motion';
import { ShuttlecockRowsSkeleton, ShuttlecockStockSkeleton } from '@/components/skeletons';
import { BatchList } from '@/components/shuttlecock/BatchList';
import { MovementList } from '@/components/shuttlecock/MovementList';
import { iconSize, mainClass, primaryButtonClass } from '@/components/styles';
import type { StockAction } from '@/components/shuttlecock/StockForm';
import {
  Metric,
  PageHeader,
  Panel,
  StatusBadge,
  EmptyState,
  Alert,
} from '@/components/ui';
import { usePagedList } from '@/components/usePagedList';
import type { PagedMovements } from '@/lib/pagination';
import { ShuttlecockBatch } from '@/lib/types';
import type { AuthSessionUser } from '@/lib/auth';
import { isManager } from '@/lib/policy';
import { Package, Plus, AlertTriangle, AlertCircle, CheckCircle2, History, Layers } from 'lucide-react';

type ShuttleTab = 'BATCHES' | 'MOVEMENTS';

export default function ShuttlecockPage() {
  const router = useRouter();
  const [batches, setBatches] = useState<ShuttlecockBatch[]>([]);
  const [totalRemaining, setTotalRemaining] = useState(0);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<AuthSessionUser | null>(null);
  const [isReconciled, setIsReconciled] = useState(true);
  const [activeTab, setActiveTab] = useState<ShuttleTab>('BATCHES');

  const movements = usePagedList<PagedMovements>('/api/shuttle/movements');
  const movementCount = movements.data?.pagination.total ?? 0;

  const loadData = async () => {
    try {
      setLoading(true);
      const [shuttleRes, userRes] = await Promise.all([
        fetch('/api/shuttle'),
        fetch('/api/auth/me'),
      ]);

      const data = await shuttleRes.json();
      setBatches(data.batches || []);
      setTotalRemaining(data.totalRemaining || 0);
      setIsReconciled(Boolean(data.isReconciled));

      const uData = await userRes.json();
      setCurrentUser(uData.user);
    } catch (err: unknown) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadData(), 0);
    return () => window.clearTimeout(timeout);
  }, []);

  const openAdjust = (batch: ShuttlecockBatch, action: StockAction) => {
    router.push(`/shuttlecock/${encodeURIComponent(batch.id)}?action=${action}`);
  };

  const tabs: MorphTabItem<ShuttleTab>[] = useMemo(() => {
    return [
      { id: 'BATCHES', label: 'Lô cầu tồn kho', count: batches.length, icon: Layers },
      { id: 'MOVEMENTS', label: 'Sổ biến động kho', count: movementCount, icon: History },
    ];
  }, [batches.length, movementCount]);

  const isAdmin = currentUser ? isManager(currentUser) : false;

  return (
    <div className="min-h-dvh">
      <Navbar user={currentUser} />

      <main className={mainClass}>
        <PageHeader
          title="Quản Lý Tồn Kho Cầu"
          description="Theo dõi xuất nhập kho chi tiết theo từng quả"
          actions={isAdmin ? (
            <LinkButton href="/shuttlecock/new" className={primaryButtonClass}>
              <Plus size={iconSize} />
              Nhập kho cầu
            </LinkButton>
          ) : undefined}
        />

        {!isReconciled && (
          <Alert tone="danger">
            <AlertTriangle size={iconSize} className="mt-0.5 shrink-0" />
            <span>Tồn kho document không khớp sổ movement. Hãy chạy kiểm tra integrity.</span>
          </Alert>
        )}

        <Panel>
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-3">
            {loading ? <ShuttlecockStockSkeleton /> : (
              <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
                <dl className="min-w-0">
                  <Metric
                    label="Tổng số quả cầu còn lại"
                    icon={<Package size={iconSize} />}
                    value={(
                      <>
                        {totalRemaining}{' '}
                        <span className="text-xs font-normal text-muted">quả</span>
                        <span className="ml-2 text-xs font-normal text-muted">(~{(totalRemaining / 12).toFixed(1)} ống)</span>
                      </>
                    )}
                  />
                </dl>
                {totalRemaining < 12 ? (
                  <StatusBadge tone="danger" icon={<AlertTriangle size={iconSize} />}>
                    Tồn kho thấp, cần nhập thêm
                  </StatusBadge>
                ) : (
                  <StatusBadge tone="success" icon={<CheckCircle2 size={iconSize} />}>
                    Tồn kho đảm bảo
                  </StatusBadge>
                )}
              </div>
            )}
            <MorphFilterTabs<ShuttleTab>
              tabs={tabs}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              layoutId="shuttlecock-tab-pill"
              className="[&_svg]:hidden sm:[&_svg]:block"
            />
          </div>
        </Panel>

        {activeTab === 'BATCHES' && (
          loading ? (
            <ShuttlecockRowsSkeleton />
          ) : batches.length > 0 ? (
            <BatchList batches={batches} isAdmin={isAdmin} onAdjust={openAdjust} />
          ) : (
            <EmptyState
              icon={<Package size={iconSize} />}
              action={isAdmin ? (
                <LinkButton href="/shuttlecock/new" className={primaryButtonClass}>
                  <Plus size={iconSize} />
                  Nhập lô cầu đầu tiên
                </LinkButton>
              ) : undefined}
            >
              <h2 className="text-base font-semibold text-ink">Chưa có lô cầu nào trong kho</h2>
              <p>Tất cả các đợt nhập cầu, số quả còn lại và đơn giá sẽ được quản lý chi tiết tại đây.</p>
            </EmptyState>
          )
        )}

        {activeTab === 'MOVEMENTS' && (
          <div className="space-y-2.5">
            {movements.error && (
              <Alert tone="danger">
                <AlertCircle size={iconSize} className="mt-0.5 shrink-0" />
                <span>{movements.error}</span>
              </Alert>
            )}
            {!movements.data ? (
              !movements.error && <ShuttlecockRowsSkeleton movements />
            ) : movements.data.movements.length > 0 ? (
              <MovementList
                movements={movements.data.movements}
                pageInfo={movements.data.pagination}
                onPageChange={movements.setPage}
                loading={movements.loading}
              />
            ) : !movements.loading && (
              <EmptyState>Chưa có biến động kho nào phát sinh.</EmptyState>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
