'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Navbar } from '@/components/Navbar';
import {
  Button,
  Card,
  Chip,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Input,
} from '@heroui/react';
import {
  Reveal,
  InteractiveCard,
  StaggerContainer,
  StaggerItem,
  MorphFilterTabs,
  MorphTabItem,
} from '@/components/motion';
import { formatMoney } from '@/lib/calculations';
import type { AuthSessionUser } from '@/lib/auth';
import type { Payment, TreasurySummary } from '@/lib/types';
import { getErrorMessage } from '@/lib/errors';
import {
  Wallet,
  History,
  AlertCircle,
  LoaderCircle,
  CreditCard,
  DollarSign,
} from 'lucide-react';

type PaymentWithOutstanding = Payment & { outstandingAmount: number; isOverdue?: boolean };
type PaymentFilter = 'ALL' | 'RECEIVABLE' | 'PAYABLE';

interface ActionModalState {
  isOpen: boolean;
  type: 'CONFIRM' | 'REFUND';
  payment: PaymentWithOutstanding | null;
  amount: number | '';
  submitting: boolean;
  error: string;
}

export default function TreasuryPage() {
  const [data, setData] = useState<TreasurySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<AuthSessionUser | null>(null);
  const [error, setError] = useState('');
  const [payments, setPayments] = useState<PaymentWithOutstanding[]>([]);
  const [filter, setFilter] = useState<PaymentFilter>('ALL');

  // HeroUI Modal state for confirm / refund payment
  const [actionModal, setActionModal] = useState<ActionModalState>({
    isOpen: false,
    type: 'CONFIRM',
    payment: null,
    amount: '',
    submitting: false,
    error: '',
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [treasuryRes, userRes, paymentsRes] = await Promise.all([
        fetch('/api/treasury'),
        fetch('/api/auth/me'),
        fetch('/api/payments'),
      ]);
      const [treasuryData, userData, paymentsData] = await Promise.all([
        treasuryRes.json(),
        userRes.json(),
        paymentsRes.json(),
      ]);
      if (!treasuryRes.ok) throw new Error(treasuryData.error || 'Không thể tải dữ liệu quỹ');
      if (!paymentsRes.ok) throw new Error(paymentsData.error || 'Không thể tải công nợ');

      setData(treasuryData);
      setCurrentUser(userData.user || null);
      setPayments(paymentsData.payments || []);
      setError('');
    } catch (reason: unknown) {
      setError(getErrorMessage(reason));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([fetch('/api/treasury'), fetch('/api/auth/me'), fetch('/api/payments')])
      .then(async ([treasuryRes, userRes, paymentsRes]) => {
        const [treasuryData, userData, paymentsData] = await Promise.all([
          treasuryRes.json(),
          userRes.json(),
          paymentsRes.json(),
        ]);
        if (!treasuryRes.ok) throw new Error(treasuryData.error || 'Không thể tải dữ liệu quỹ');
        if (!paymentsRes.ok) throw new Error(paymentsData.error || 'Không thể tải công nợ');
        if (active) {
          setData(treasuryData);
          setCurrentUser(userData.user || null);
          setPayments(paymentsData.payments || []);
        }
      })
      .catch((reason: unknown) => active && setError(getErrorMessage(reason)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const openConfirmModal = (payment: PaymentWithOutstanding) => {
    setActionModal({
      isOpen: true,
      type: 'CONFIRM',
      payment,
      amount: payment.outstandingAmount,
      submitting: false,
      error: '',
    });
  };

  const openRefundModal = (payment: PaymentWithOutstanding) => {
    const refundable = payment.paidAmount - payment.refundedAmount;
    setActionModal({
      isOpen: true,
      type: 'REFUND',
      payment,
      amount: refundable,
      submitting: false,
      error: '',
    });
  };

  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal.payment) return;
    const amount = Number(actionModal.amount);
    if (!Number.isInteger(amount) || amount <= 0) {
      setActionModal((prev) => ({ ...prev, error: 'Số tiền không hợp lệ' }));
      return;
    }

    setActionModal((prev) => ({ ...prev, submitting: true, error: '' }));
    try {
      const response = await fetch(`/api/payments/${encodeURIComponent(actionModal.payment.id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: actionModal.type,
          amount,
          method: 'BANK_TRANSFER',
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Thao tác không thành công');

      setActionModal((prev) => ({ ...prev, isOpen: false, submitting: false }));
      await loadData();
    } catch (err: unknown) {
      setActionModal((prev) => ({ ...prev, submitting: false, error: getErrorMessage(err) }));
    }
  };

  const filterTabs: MorphTabItem<PaymentFilter>[] = useMemo(() => {
    const activePayments = payments.filter((p) => p.status !== 'CANCELLED');
    const recCount = activePayments.filter((p) => p.direction === 'RECEIVABLE').length;
    const payCount = activePayments.filter((p) => p.direction === 'PAYABLE').length;
    return [
      { id: 'ALL', label: 'Tất cả công nợ', count: activePayments.length },
      { id: 'RECEIVABLE', label: 'CLB cần thu', count: recCount },
      { id: 'PAYABLE', label: 'CLB cần hoàn', count: payCount },
    ];
  }, [payments]);

  const filteredPayments = useMemo(() => {
    const active = payments.filter((p) => p.status !== 'CANCELLED');
    if (filter === 'RECEIVABLE') return active.filter((p) => p.direction === 'RECEIVABLE');
    if (filter === 'PAYABLE') return active.filter((p) => p.direction === 'PAYABLE');
    return active;
  }, [payments, filter]);

  return (
    <div className="club-page club-treasury min-h-screen pb-24 sm:pb-12 bg-[#FBF9F5]">
      <Navbar user={currentUser} />

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        <Reveal>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#1A1D20] tracking-tight">
              Quỹ Chung Của Nhóm
            </h1>
            <Chip size="sm" variant="flat" className="font-bold text-[10px] bg-[#EFEAE0] text-[#24282D]">
              Minh bạch 100%
            </Chip>
          </div>
          <p className="text-xs sm:text-sm text-[#7E868F] mt-0.5">
            Sổ quỹ chung xuyên suốt các quý, theo dõi biến động dòng tiền thực tế
          </p>
        </Reveal>

        {loading && (
          <div className="club-state-panel">
            <LoaderCircle className="animate-spin" size={20} /> Đang đối soát quỹ…
          </div>
        )}
        {error && (
          <div className="club-state-panel club-state-error">
            <AlertCircle size={20} /> {error}
          </div>
        )}

        {/* Card Số dư quỹ (Charcoal & Cream Contrast) */}
        {!loading && !error && (
          <Reveal delay={0.05}>
            <Card className="club-feature-panel bg-[#24282D] text-[#FBF9F5] rounded-2xl border border-[#24282D] p-6 shadow-md space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#DDD5C7]">Số dư quỹ hiện tại</span>
                <div className="p-2.5 bg-white/10 text-[#FBF9F5] rounded-xl">
                  <Wallet size={20} />
                </div>
              </div>

              <div className="text-3xl sm:text-4xl font-black text-[#FBF9F5] tracking-tight">
                {formatMoney(data?.currentFundBalance || 0)}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/10 text-xs">
                <div className="p-2.5 bg-white/5 rounded-xl border border-white/10">
                  <span className="text-[#DDD5C7] block text-[11px] font-medium">Số dư đầu kỳ</span>
                  <span className="font-bold text-[#FBF9F5]">{formatMoney(data?.startingBalance || 0)}</span>
                </div>
                <div className="p-2.5 bg-white/5 rounded-xl border border-white/10">
                  <span className="text-[#DDD5C7] block text-[11px] font-medium">Tổng thực thu</span>
                  <span className="font-bold text-[#FAF8F5]">+{formatMoney(data?.totalIncome || 0)}</span>
                </div>
                <div className="p-2.5 bg-white/5 rounded-xl border border-white/10">
                  <span className="text-[#DDD5C7] block text-[11px] font-medium">Còn phải thu</span>
                  <span className="font-bold text-[#E8DCB8]">{formatMoney(data?.totalReceivable || 0)}</span>
                </div>
                <div className="p-2.5 bg-white/5 rounded-xl border border-white/10">
                  <span className="text-[#DDD5C7] block text-[11px] font-medium">Còn phải trả</span>
                  <span className="font-bold text-[#F1CECE]">{formatMoney(data?.totalPayable || 0)}</span>
                </div>
              </div>
            </Card>
          </Reveal>
        )}

        {/* Công nợ đang mở */}
        {!loading && !error && (
          <Reveal delay={0.08} className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CreditCard size={18} className="text-[#6B7280]" />
                <h2 className="font-bold text-[#1A1D20] text-base">Công nợ thành viên & khách</h2>
              </div>

              {payments.length > 0 && (
                <MorphFilterTabs<PaymentFilter>
                  tabs={filterTabs}
                  activeTab={filter}
                  onTabChange={setFilter}
                  layoutId="treasury-filter-pill"
                />
              )}
            </div>

            {filteredPayments.length > 0 ? (
              <div className="space-y-2">
                {filteredPayments.map((payment) => (
                  <Card key={payment.id} className="p-3.5 bg-white rounded-xl border border-[#EAE5DC] shadow-xs">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#1A1D20] text-xs block">{payment.payerName}</span>
                          <Chip
                            size="sm"
                            variant="flat"
                            className={`h-4 text-[10px] font-bold ${
                              payment.direction === 'RECEIVABLE'
                                ? 'bg-[#FDF4F4] text-[#9B3D3D]'
                                : 'bg-[#F5F2EC] text-[#546577]'
                            }`}
                          >
                            {payment.direction === 'RECEIVABLE' ? 'CLB cần thu' : 'CLB cần hoàn'}
                          </Chip>
                        </div>
                        <span className="text-[11px] text-[#7E868F] mt-0.5 block">
                          Trạng thái: {payment.status}
                          {payment.isOverdue ? ' • QUÁ HẠN' : ''}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 sm:gap-3">
                        <div className="text-right">
                          <span
                            className={
                              payment.direction === 'RECEIVABLE'
                                ? 'font-black text-[#9B3D3D] text-sm block'
                                : 'font-black text-[#546577] text-sm block'
                            }
                          >
                            {payment.outstandingAmount > 0 ? formatMoney(payment.outstandingAmount) : 'Đã đủ'}
                          </span>
                          <span className="text-[10px] text-[#8C939B]">
                            Đã xử lý {formatMoney(payment.paidAmount)}
                          </span>
                        </div>

                        {payment.outstandingAmount > 0 && (
                          <Button
                            size="sm"
                            color="primary"
                            variant="solid"
                            className="font-bold rounded-xl text-xs bg-[#24282D] text-[#FBF9F5] shadow-xs"
                            onPress={() => openConfirmModal(payment)}
                          >
                            {payment.direction === 'RECEIVABLE' ? 'Xác nhận thu' : 'Xác nhận trả'}
                          </Button>
                        )}

                        {payment.direction === 'RECEIVABLE' &&
                          payment.paidAmount > payment.refundedAmount && (
                            <Button
                              size="sm"
                              color="danger"
                              variant="flat"
                              className="font-bold rounded-xl text-xs"
                              onPress={() => openRefundModal(payment)}
                            >
                              Hoàn tiền
                            </Button>
                          )}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-dashed border-[#DDD7CC] p-6 text-center text-xs text-[#7E868F]">
                Không có khoản công nợ nào trong mục này.
              </div>
            )}
          </Reveal>
        )}

        {/* Lịch sử biến động quỹ */}
        {!loading && !error && (
          <Reveal delay={0.1} className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History size={18} className="text-[#6B7280]" />
                <h2 className="font-bold text-[#1A1D20] text-base">Lịch sử thu chi quỹ</h2>
              </div>
              <Chip size="sm" variant="flat" className="text-[11px] bg-[#EFEAE0] text-[#5A626A]">
                Tự động đối soát
              </Chip>
            </div>

            <StaggerContainer className="space-y-2 text-xs">
              {data?.recentLogs && data.recentLogs.length > 0 ? (
                data.recentLogs.map((log) => (
                  <StaggerItem key={log.id}>
                    <InteractiveCard className="p-3.5 bg-white rounded-xl border border-[#EAE5DC] shadow-xs flex items-center justify-between">
                      <div>
                        <span className="font-bold text-[#1A1D20] block text-xs">{log.description}</span>
                        <span className="text-[#8C939B] text-[11px]">
                          {log.createdAt?.slice(0, 10)} • Ghi nhận bởi: <strong>{log.createdByName}</strong>
                        </span>
                      </div>
                      <Chip
                        size="sm"
                        variant="flat"
                        className={`font-black text-xs ${
                          log.direction === 'IN'
                            ? 'bg-[#EBF2ED] text-[#2A4B3A]'
                            : 'bg-[#FDF4F4] text-[#9B3D3D]'
                        }`}
                      >
                        {log.direction === 'IN' ? `+${formatMoney(log.amount)}` : `-${formatMoney(log.amount)}`}
                      </Chip>
                    </InteractiveCard>
                  </StaggerItem>
                ))
              ) : (
                <div className="bg-white rounded-xl border border-dashed border-[#DDD7CC] p-8 text-center text-xs text-[#7E868F]">
                  Chưa có giao dịch quỹ phát sinh gần đây.
                </div>
              )}
            </StaggerContainer>
          </Reveal>
        )}
      </main>

      {/* HeroUI Action Modal (Thay thế prompt dialog) */}
      <Modal
        isOpen={actionModal.isOpen}
        onClose={() => setActionModal((prev) => ({ ...prev, isOpen: false }))}
        placement="center"
        backdrop="blur"
        size="sm"
        classNames={{
          base: 'bg-white rounded-2xl border border-[#EAE5DC] shadow-xl overflow-hidden',
          header: 'border-b border-[#EAE5DC] py-4 px-6',
          body: 'py-5 px-6',
          footer: 'border-t border-[#EAE5DC] py-3.5 px-6',
        }}
      >
        <ModalContent>
          {() => (
            <>
              <ModalHeader className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F5F2EC] text-[#24282D] flex items-center justify-center font-bold border border-[#E8E2D6]">
                  <DollarSign size={18} />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#1A1D20]">
                    {actionModal.type === 'CONFIRM'
                      ? actionModal.payment?.direction === 'RECEIVABLE'
                        ? 'Xác nhận thu tiền'
                        : 'Xác nhận trả tiền'
                      : 'Xác nhận hoàn tiền'}
                  </h3>
                  <p className="text-xs text-[#7E868F]">
                    Người liên quan: <strong>{actionModal.payment?.payerName}</strong>
                  </p>
                </div>
              </ModalHeader>

              <ModalBody className="gap-4">
                {actionModal.error && (
                  <div className="p-3 bg-[#FDF4F4] border border-[#F1CECE] text-[#9B3D3D] rounded-xl text-xs flex items-center gap-2">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{actionModal.error}</span>
                  </div>
                )}

                <form id="treasury-action-form" onSubmit={handleModalSubmit} className="space-y-3">
                  <Input
                    type="number"
                    label="Số tiền (VNĐ)"
                    labelPlacement="outside"
                    isRequired
                    min={1000}
                    step={1000}
                    value={actionModal.amount ? String(actionModal.amount) : ''}
                    onValueChange={(val) =>
                      setActionModal((prev) => ({ ...prev, amount: val === '' ? '' : Number(val) }))
                    }
                    variant="bordered"
                    radius="lg"
                    startContent={<DollarSign size={16} className="text-[#8C939B]" />}
                    classNames={{
                      inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                      label: 'text-xs font-bold text-[#4B5259]',
                    }}
                  />
                  <p className="text-[11px] text-[#8C939B]">
                    Giao dịch sẽ được cập nhật trực tiếp vào sổ quỹ chung và lịch sử thu chi.
                  </p>
                </form>
              </ModalBody>

              <ModalFooter>
                <Button
                  variant="light"
                  onPress={() => setActionModal((prev) => ({ ...prev, isOpen: false }))}
                  className="font-semibold text-[#6B7280]"
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  form="treasury-action-form"
                  color="primary"
                  isLoading={actionModal.submitting}
                  className="font-bold rounded-xl bg-[#24282D] text-[#FBF9F5] shadow-xs"
                >
                  {actionModal.submitting ? 'Đang xử lý...' : 'Xác nhận'}
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </div>
  );
}
