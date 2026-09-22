'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Button,
  Chip,
  Card,
  CardBody,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Input,
  Checkbox,
} from '@heroui/react';
import { Navbar } from '@/components/Navbar';
import {
  Reveal,
  InteractiveCard,
  StaggerContainer,
  StaggerItem,
  MorphFilterTabs,
  MorphTabItem,
} from '@/components/motion';
import { formatMoney } from '@/lib/calculations';
import { InventoryMovement, ShuttlecockBatch } from '@/lib/types';
import type { AuthSessionUser } from '@/lib/auth';
import { getErrorMessage } from '@/lib/errors';
import { Package, Plus, AlertTriangle, AlertCircle, CheckCircle2, LoaderCircle, History, Wrench, Layers } from 'lucide-react';

type ShuttleTab = 'BATCHES' | 'MOVEMENTS';

interface AdjustModalState {
  isOpen: boolean;
  action: 'DAMAGED' | 'ADJUSTMENT';
  batch: ShuttlecockBatch | null;
  value: number | '';
  reason: string;
  submitting: boolean;
  error: string;
}

export default function ShuttlecockPage() {
  const [batches, setBatches] = useState<ShuttlecockBatch[]>([]);
  const [totalRemaining, setTotalRemaining] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthSessionUser | null>(null);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [isReconciled, setIsReconciled] = useState(true);
  const [activeTab, setActiveTab] = useState<ShuttleTab>('BATCHES');

  // Form state
  const [brandName, setBrandName] = useState('');
  const [tubeQuantity, setTubeQuantity] = useState<number | ''>('');
  const [ballsPerTube, setBallsPerTube] = useState<number | ''>(12);
  const [pricePerTube, setPricePerTube] = useState<number | ''>('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [isPaidFromTreasury, setIsPaidFromTreasury] = useState(false);

  // Adjust stock HeroUI modal
  const [adjustModal, setAdjustModal] = useState<AdjustModalState>({
    isOpen: false,
    action: 'DAMAGED',
    batch: null,
    value: '',
    reason: '',
    submitting: false,
    error: '',
  });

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
      setMovements(data.movements || []);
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

  const handleAddBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandName.trim()) return alert('Vui lòng nhập thương hiệu / loại cầu');
    if (tubeQuantity === '' || Number(tubeQuantity) <= 0) return alert('Vui lòng nhập số ống mua hợp lệ');
    if (ballsPerTube === '' || Number(ballsPerTube) <= 0) return alert('Vui lòng nhập số quả / ống hợp lệ');
    if (pricePerTube === '' || Number(pricePerTube) <= 0) return alert('Vui lòng nhập giá mua 1 ống hợp lệ');

    try {
      setSubmitting(true);
      const res = await fetch('/api/shuttle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandName: brandName.trim(),
          tubeQuantity: Number(tubeQuantity),
          ballsPerTube: Number(ballsPerTube),
          pricePerTube: Number(pricePerTube),
          notes: notes.trim() || undefined,
          isPaidFromTreasury,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi nhập kho');

      setShowModal(false);
      setBrandName('');
      setTubeQuantity('');
      setPricePerTube('');
      setNotes('');
      await loadData();
    } catch (err: unknown) {
      alert(getErrorMessage(err, 'Không thể nhập kho cầu'));
    } finally {
      setSubmitting(false);
    }
  };

  const openAdjustModal = (batch: ShuttlecockBatch, action: 'DAMAGED' | 'ADJUSTMENT') => {
    setAdjustModal({
      isOpen: true,
      action,
      batch,
      value: action === 'DAMAGED' ? 1 : batch.remainingBalls,
      reason: action === 'DAMAGED' ? 'Cầu hỏng khi chơi' : 'Kiểm kê định kỳ',
      submitting: false,
      error: '',
    });
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustModal.batch) return;
    const value = Number(adjustModal.value);
    if (!Number.isInteger(value) || value < 0) {
      setAdjustModal((prev) => ({ ...prev, error: 'Số lượng không hợp lệ' }));
      return;
    }
    if (!adjustModal.reason.trim()) {
      setAdjustModal((prev) => ({ ...prev, error: 'Vui lòng nhập lý do điều chỉnh' }));
      return;
    }

    setAdjustModal((prev) => ({ ...prev, submitting: true, error: '' }));
    try {
      const response = await fetch('/api/shuttle', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          adjustModal.action === 'DAMAGED'
            ? {
                action: adjustModal.action,
                batchId: adjustModal.batch.id,
                quantity: value,
                reason: adjustModal.reason.trim(),
                version: adjustModal.batch.version || 0,
              }
            : {
                action: adjustModal.action,
                batchId: adjustModal.batch.id,
                newRemaining: value,
                reason: adjustModal.reason.trim(),
                version: adjustModal.batch.version || 0,
              }
        ),
      });

      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Không thể điều chỉnh kho');

      setAdjustModal((prev) => ({ ...prev, isOpen: false, submitting: false }));
      await loadData();
    } catch (reasonValue: unknown) {
      setAdjustModal((prev) => ({ ...prev, submitting: false, error: getErrorMessage(reasonValue) }));
    }
  };

  const tabs: MorphTabItem<ShuttleTab>[] = useMemo(() => {
    return [
      { id: 'BATCHES', label: 'Lô cầu tồn kho', count: batches.length, icon: Layers },
      { id: 'MOVEMENTS', label: 'Sổ biến động kho', count: movements.length, icon: History },
    ];
  }, [batches.length, movements.length]);

  const isAdmin = true;

  return (
    <div className="club-page club-shuttlecock min-h-screen pb-24 sm:pb-12 bg-[#FBF9F5]">
      <Navbar user={currentUser} />

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        <Reveal className="flex items-center justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#1A1D20] tracking-tight">
              Quản Lý Tồn Kho Cầu
            </h1>
            <p className="text-xs sm:text-sm text-[#7E868F] mt-0.5">
              Theo dõi xuất nhập kho chi tiết theo từng quả
            </p>
          </div>

          {isAdmin && (
            <Button
              color="primary"
              variant="solid"
              size="md"
              startContent={<Plus size={16} />}
              onPress={() => setShowModal(true)}
              className="font-bold rounded-xl shadow-xs bg-[#24282D] text-[#FBF9F5] hover:bg-[#353A42]"
            >
              Nhập kho cầu
            </Button>
          )}
        </Reveal>

        {!isReconciled && (
          <div className="club-state-panel club-state-error">
            <AlertTriangle size={20} />
            Tồn kho document không khớp sổ movement. Hãy chạy kiểm tra integrity.
          </div>
        )}

        {/* Tồn kho tổng quan */}
        <Reveal delay={0.05}>
          <Card className="bg-white rounded-2xl border border-[#EAE5DC] p-5 shadow-xs">
            <CardBody className="p-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-13 h-13 rounded-2xl bg-[#FAF4E8] text-[#9E6E2A] flex items-center justify-center border border-[#F0E2C8] shadow-xs">
                    <Package size={26} />
                  </div>
                  <div>
                    <span className="text-xs text-[#7E868F] block font-medium">Tổng số quả cầu còn lại</span>
                    <div className="text-2xl sm:text-3xl font-black text-[#1A1D20] tracking-tight">
                      {totalRemaining} <span className="text-sm font-normal text-[#7E868F]">quả</span>
                      <span className="text-xs text-[#8C939B] font-normal ml-2">
                        (~{(totalRemaining / 12).toFixed(1)} ống)
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  {totalRemaining < 12 ? (
                    <Chip
                      size="md"
                      variant="flat"
                      startContent={<AlertTriangle size={15} />}
                      className="font-bold text-xs px-3 bg-[#FDF4F4] text-[#9B3D3D] border border-[#F1CECE]"
                    >
                      Tồn kho thấp, cần nhập thêm
                    </Chip>
                  ) : (
                    <Chip
                      size="md"
                      variant="flat"
                      startContent={<CheckCircle2 size={15} />}
                      className="font-bold text-xs px-3 bg-[#EBF2ED] text-[#2A4B3A] border border-[#CCE0D2]"
                    >
                      Tồn kho đảm bảo
                    </Chip>
                  )}
                </div>
              </div>
            </CardBody>
          </Card>
        </Reveal>

        {/* Morph Tabs for switching between Batches & Movements */}
        <Reveal delay={0.08} className="flex items-center justify-between">
          <MorphFilterTabs<ShuttleTab>
            tabs={tabs}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            layoutId="shuttlecock-tab-pill"
          />
        </Reveal>

        {/* TAB 1: Danh sách các lô cầu đã nhập */}
        {activeTab === 'BATCHES' && (
          <Reveal delay={0.1} className="space-y-3">
            {loading ? (
              <div className="club-state-panel">
                <LoaderCircle className="animate-spin" size={20} /> Đang kiểm kê kho cầu…
              </div>
            ) : (
              <StaggerContainer className="space-y-3">
                {batches.map((b) => (
                  <StaggerItem key={b.id}>
                    <InteractiveCard className="bg-white p-4 sm:p-5 rounded-2xl border border-[#EAE5DC] shadow-xs hover:border-[#24282D] transition">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-[#1A1D20] text-sm">{b.brandName}</span>
                            <Chip size="sm" variant="flat" className="font-mono text-[10px] h-5 bg-[#EFEAE0] text-[#24282D]">
                              {b.batchCode}
                            </Chip>
                          </div>
                          <div className="text-xs text-[#7E868F] mt-1">
                            Ngày mua: {b.purchaseDate} • Người mua: <strong>{b.payerName || 'Nhóm'}</strong>
                            {b.notes && ` • Ghi chú: ${b.notes}`}
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-6 text-xs">
                          <div>
                            <span className="text-[#8C939B] block text-[11px]">Đơn giá</span>
                            <span className="font-bold text-[#4B5259]">
                              {formatMoney(b.pricePerTube)} / ống (~{formatMoney(b.pricePerBall)} / quả)
                            </span>
                          </div>

                          <div className="text-right">
                            <span className="text-[#8C939B] block text-[11px]">Còn lại</span>
                            <span className="font-black text-[#9E6E2A] text-base">
                              {b.remainingBalls} / {b.totalBalls} <span className="text-xs font-normal text-[#8C939B]">quả</span>
                            </span>
                          </div>
                          {isAdmin && (
                            <div className="flex gap-1">
                              <Button
                                isIconOnly
                                size="sm"
                                variant="flat"
                                className="bg-[#FAF4E8] text-[#9E6E2A] rounded-xl"
                                title="Ghi nhận hỏng/mất"
                                onPress={() => openAdjustModal(b, 'DAMAGED')}
                              >
                                <AlertTriangle size={14} />
                              </Button>
                              <Button
                                isIconOnly
                                size="sm"
                                variant="flat"
                                className="bg-[#F5F2EC] text-[#24282D] rounded-xl"
                                title="Kiểm kê"
                                onPress={() => openAdjustModal(b, 'ADJUSTMENT')}
                              >
                                <Wrench size={14} />
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </InteractiveCard>
                  </StaggerItem>
                ))}
              </StaggerContainer>
            )}

            {!loading && batches.length === 0 && (
              <div className="bg-white rounded-2xl border border-dashed border-[#DDD7CC] p-10 text-center space-y-3">
                <div className="w-12 h-12 bg-[#FAF4E8] text-[#9E6E2A] rounded-xl flex items-center justify-center mx-auto">
                  <Package size={24} />
                </div>
                <div className="space-y-1">
                  <h3 className="font-bold text-[#1A1D20] text-sm">Chưa có lô cầu nào trong kho</h3>
                  <p className="text-xs text-[#7E868F] max-w-sm mx-auto">
                    Tất cả các đợt nhập cầu, số quả còn lại và đơn giá sẽ được quản lý chi tiết tại đây.
                  </p>
                </div>
                {isAdmin && (
                  <div className="pt-1">
                    <Button
                      color="primary"
                      variant="solid"
                      size="sm"
                      startContent={<Plus size={15} />}
                      onPress={() => setShowModal(true)}
                      className="font-bold rounded-xl shadow-xs bg-[#24282D] text-[#FBF9F5]"
                    >
                      Nhập lô cầu đầu tiên
                    </Button>
                  </div>
                )}
              </div>
            )}
          </Reveal>
        )}

        {/* TAB 2: Sổ biến động kho */}
        {activeTab === 'MOVEMENTS' && (
          <Reveal delay={0.1} className="space-y-3">
            <div className="space-y-2">
              {movements.length > 0 ? (
                movements.slice(0, 30).map((movement) => (
                  <Card key={movement.id} className="p-3.5 bg-white rounded-xl border border-[#EAE5DC] shadow-xs">
                    <CardBody className="p-0">
                      <div className="flex justify-between items-center gap-3 text-xs">
                        <div>
                          <strong className="text-[#1A1D20] text-sm">{movement.type}</strong>
                          <p className="text-[#7E868F] text-[11px] mt-0.5">
                            {movement.reason || movement.sessionId || movement.batchId}
                          </p>
                        </div>
                        <span
                          className={
                            movement.quantity >= 0
                              ? 'font-black text-[#3D6852] text-sm'
                              : 'font-black text-[#9B3D3D] text-sm'
                          }
                        >
                          {movement.quantity >= 0 ? '+' : ''}
                          {movement.quantity} quả
                        </span>
                      </div>
                    </CardBody>
                  </Card>
                ))
              ) : (
                <div className="bg-white rounded-xl border border-dashed border-[#DDD7CC] p-6 text-center text-xs text-[#7E868F]">
                  Chưa có biến động kho nào phát sinh.
                </div>
              )}
            </div>
          </Reveal>
        )}

        {/* Modal Nhập Lô Cầu */}
        <Modal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          placement="center"
          backdrop="blur"
          size="md"
          classNames={{
            base: 'bg-white rounded-2xl border border-[#EAE5DC] shadow-xl overflow-hidden',
            header: 'border-b border-[#EAE5DC] py-4 px-6',
            body: 'py-5 px-6',
            footer: 'border-t border-[#EAE5DC] py-3.5 px-6',
          }}
        >
          <ModalContent>
            {() => (
              <form onSubmit={handleAddBatch}>
                <ModalHeader className="flex-col gap-0.5">
                  <h3 className="text-base font-bold text-[#1A1D20]">Nhập Lô Cầu Mới</h3>
                  <p className="text-xs text-[#7E868F] font-normal">
                    Hệ thống tự chia đều: Đơn giá 1 quả = Giá ống / Số quả
                  </p>
                </ModalHeader>

                <ModalBody className="gap-3.5 text-xs">
                  <Input
                    label="Thương hiệu / Loại cầu"
                    labelPlacement="outside"
                    placeholder="VD: Yonex AS-50, Ba Sao..."
                    value={brandName}
                    onValueChange={setBrandName}
                    variant="bordered"
                    radius="lg"
                    isRequired
                    classNames={{
                      inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                      label: 'text-xs font-bold text-[#4B5259]',
                    }}
                  />

                  <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#EAE5DC]">
                    <Checkbox
                      isSelected={isPaidFromTreasury}
                      onValueChange={setIsPaidFromTreasury}
                      size="sm"
                      classNames={{
                        label: 'text-xs text-[#4B5259] font-medium',
                      }}
                    >
                      Đã thanh toán trực tiếp từ quỹ (bỏ chọn nếu thành viên mua ứng)
                    </Checkbox>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      type="number"
                      label="Số ống mua"
                      labelPlacement="outside"
                      placeholder="VD: 5"
                      min={1}
                      value={tubeQuantity === '' ? '' : String(tubeQuantity)}
                      onValueChange={(v) => setTubeQuantity(v === '' ? '' : Number(v))}
                      variant="bordered"
                      radius="lg"
                      isRequired
                      classNames={{
                        inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                        label: 'text-xs font-bold text-[#4B5259]',
                      }}
                    />
                    <Input
                      type="number"
                      label="Số quả / ống"
                      labelPlacement="outside"
                      placeholder="12"
                      min={1}
                      value={ballsPerTube === '' ? '' : String(ballsPerTube)}
                      onValueChange={(v) => setBallsPerTube(v === '' ? '' : Number(v))}
                      variant="bordered"
                      radius="lg"
                      isRequired
                      classNames={{
                        inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                        label: 'text-xs font-bold text-[#4B5259]',
                      }}
                    />
                  </div>

                  <Input
                    type="number"
                    label="Giá mua 1 ống (₫)"
                    labelPlacement="outside"
                    placeholder="VD: 310000"
                    step={1000}
                    value={pricePerTube === '' ? '' : String(pricePerTube)}
                    onValueChange={(v) => setPricePerTube(v === '' ? '' : Number(v))}
                    variant="bordered"
                    radius="lg"
                    isRequired
                    classNames={{
                      inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                      label: 'text-xs font-bold text-[#4B5259]',
                    }}
                  />

                  {Number(tubeQuantity) > 0 && Number(ballsPerTube) > 0 && Number(pricePerTube) > 0 && (
                    <div className="p-3 bg-[#F5F2EC] rounded-xl border border-[#EAE5DC] text-[#4B5259]">
                      Tổng nhập: <strong>{Number(tubeQuantity) * Number(ballsPerTube)} quả</strong> • Đơn giá:{' '}
                      <strong>{formatMoney(Math.ceil(Number(pricePerTube) / Number(ballsPerTube)))} / quả</strong>
                    </div>
                  )}

                  <Input
                    label="Ghi chú (người mua / địa điểm)"
                    labelPlacement="outside"
                    placeholder="VD: Mua ứng tại cửa hàng thể thao"
                    value={notes}
                    onValueChange={setNotes}
                    variant="bordered"
                    radius="lg"
                    classNames={{
                      inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                      label: 'text-xs font-bold text-[#4B5259]',
                    }}
                  />
                </ModalBody>

                <ModalFooter>
                  <Button
                    variant="light"
                    onPress={() => setShowModal(false)}
                    className="font-semibold text-[#6B7280]"
                  >
                    Hủy
                  </Button>
                  <Button
                    type="submit"
                    color="primary"
                    variant="solid"
                    isLoading={submitting}
                    className="font-bold rounded-xl bg-[#24282D] text-[#FBF9F5] shadow-xs"
                  >
                    Lưu lô nhập kho
                  </Button>
                </ModalFooter>
              </form>
            )}
          </ModalContent>
        </Modal>

        {/* Modal Điều Chỉnh / Báo Hỏng Kho Cầu */}
        <Modal
          isOpen={adjustModal.isOpen}
          onClose={() => setAdjustModal((prev) => ({ ...prev, isOpen: false }))}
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
              <form onSubmit={handleAdjustSubmit}>
                <ModalHeader className="flex-col gap-0.5">
                  <h3 className="text-base font-bold text-[#1A1D20]">
                    {adjustModal.action === 'DAMAGED' ? 'Ghi nhận cầu hỏng / mất' : 'Kiểm kê điều chỉnh kho'}
                  </h3>
                  <p className="text-xs text-[#7E868F] font-normal">
                    Lô cầu: <strong>{adjustModal.batch?.brandName}</strong> ({adjustModal.batch?.batchCode})
                  </p>
                </ModalHeader>

                <ModalBody className="gap-3 text-xs">
                  {adjustModal.error && (
                    <div className="p-3 bg-[#FDF4F4] border border-[#F1CECE] text-[#9B3D3D] rounded-xl text-xs flex items-center gap-2">
                      <AlertCircle size={16} className="shrink-0" />
                      <span>{adjustModal.error}</span>
                    </div>
                  )}

                  <Input
                    type="number"
                    label={adjustModal.action === 'DAMAGED' ? 'Số quả hỏng / mất' : 'Số quả thực tế còn lại'}
                    labelPlacement="outside"
                    min={0}
                    value={adjustModal.value === '' ? '' : String(adjustModal.value)}
                    onValueChange={(v) =>
                      setAdjustModal((prev) => ({ ...prev, value: v === '' ? '' : Number(v) }))
                    }
                    variant="bordered"
                    radius="lg"
                    isRequired
                    classNames={{
                      inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                      label: 'text-xs font-bold text-[#4B5259]',
                    }}
                  />

                  <Input
                    label="Lý do điều chỉnh"
                    labelPlacement="outside"
                    placeholder="VD: Cầu bị gãy cánh trong buổi tập..."
                    value={adjustModal.reason}
                    onValueChange={(v) => setAdjustModal((prev) => ({ ...prev, reason: v }))}
                    variant="bordered"
                    radius="lg"
                    isRequired
                    classNames={{
                      inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                      label: 'text-xs font-bold text-[#4B5259]',
                    }}
                  />
                </ModalBody>

                <ModalFooter>
                  <Button
                    variant="light"
                    onPress={() => setAdjustModal((prev) => ({ ...prev, isOpen: false }))}
                    className="font-semibold text-[#6B7280]"
                  >
                    Hủy
                  </Button>
                  <Button
                    type="submit"
                    color={adjustModal.action === 'DAMAGED' ? 'warning' : 'primary'}
                    isLoading={adjustModal.submitting}
                    className="font-bold rounded-xl bg-[#24282D] text-[#FBF9F5] shadow-xs"
                  >
                    {adjustModal.submitting ? 'Đang lưu...' : 'Xác nhận'}
                  </Button>
                </ModalFooter>
              </form>
            )}
          </ModalContent>
        </Modal>
      </main>
    </div>
  );
}
