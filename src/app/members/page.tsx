'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Navbar } from '@/components/Navbar';
import {
  Button,
  Chip,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Input,
  Textarea,
  Tooltip,
} from '@heroui/react';
import {
  Reveal,
  InteractiveCard,
  StaggerContainer,
  StaggerItem,
  MorphFilterTabs,
  MorphTabItem,
} from '@/components/motion';
import { formatMoney, formatMoneyShort } from '@/lib/calculations';
import type { AuthSessionUser } from '@/lib/auth';
import type { MemberReport } from '@/lib/types';
import { getErrorMessage } from '@/lib/errors';
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  Users,
  UserPlus,
  Pencil,
  Trash2,
  Phone,
  Building2,
  CreditCard,
  DollarSign,
  Search,
} from 'lucide-react';

interface MemberFormData {
  name: string;
  phone: string;
  fixedCourtFee: number;
  paidAmount: number;
  bankName: string;
  bankAccount: string;
  notes: string;
}

const initialFormData: MemberFormData = {
  name: '',
  phone: '',
  fixedCourtFee: 0,
  paidAmount: 0,
  bankName: '',
  bankAccount: '',
  notes: '',
};

type MemberFilter = 'ALL' | 'PAID' | 'DEBT';

export default function MembersPage() {
  const [members, setMembers] = useState<MemberReport[]>([]);
  const [currentUser, setCurrentUser] = useState<AuthSessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [quarterName, setQuarterName] = useState('Quý hiện tại');
  const [quarterId, setQuarterId] = useState('');
  const [quarterStatus, setQuarterStatus] = useState('');

  // Filter & Search states
  const [filter, setFilter] = useState<MemberFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal states
  const [showModal, setShowModal] = useState(false);
  const [editingMember, setEditingMember] = useState<MemberReport | null>(null);
  const [formData, setFormData] = useState<MemberFormData>(initialFormData);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [membersRes, userRes] = await Promise.all([fetch('/api/members'), fetch('/api/auth/me')]);
      const [memberData, userData] = await Promise.all([membersRes.json(), userRes.json()]);
      if (!membersRes.ok) throw new Error(memberData.error || 'Không thể tải danh sách thành viên');
      setMembers(memberData.members || []);
      setCurrentUser(userData.user || null);
      setQuarterName(memberData.quarterName || 'Quý hiện tại');
      setQuarterId(memberData.quarterId || '');
      setQuarterStatus(memberData.quarterStatus || '');
      setError('');
    } catch (reason: unknown) {
      setError(getErrorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetch('/api/members'), fetch('/api/auth/me')])
      .then(async ([membersRes, userRes]) => {
        const [memberData, userData] = await Promise.all([membersRes.json(), userRes.json()]);
        if (!membersRes.ok) throw new Error(memberData.error || 'Không thể tải danh sách thành viên');
        if (active) {
          setMembers(memberData.members || []);
          setCurrentUser(userData.user || null);
          setQuarterName(memberData.quarterName || 'Quý hiện tại');
          setQuarterId(memberData.quarterId || '');
          setQuarterStatus(memberData.quarterStatus || '');
        }
      })
      .catch((reason: unknown) => active && setError(getErrorMessage(reason)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const openCreateModal = () => {
    setEditingMember(null);
    setFormData(initialFormData);
    setFormError('');
    setShowModal(true);
  };

  const openEditModal = (m: MemberReport) => {
    setEditingMember(m);
    setFormData({
      name: m.name,
      phone: m.phone,
      fixedCourtFee: m.fixedCourtFee,
      paidAmount: m.paidCourtFee,
      bankName: m.bankName || '',
      bankAccount: m.bankAccount || '',
      notes: '',
    });
    setFormError('');
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingMember(null);
    setFormData(initialFormData);
    setFormError('');
  };

  const isSelfMember = (m: MemberReport) => {
    if (!currentUser) return false;
    if (m.userId && m.userId === currentUser.id) return true;
    if (m.phone && m.phone === currentUser.phone) return true;
    return false;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setFormError('Vui lòng nhập họ và tên');
      return;
    }
    if (!formData.phone.trim()) {
      setFormError('Vui lòng nhập số điện thoại');
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      if (editingMember) {
        // Cập nhật thành viên
        const res = await fetch(`/api/members/${editingMember.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: formData.name.trim(),
            phone: formData.phone.trim(),
            fixedCourtFee: Number(formData.fixedCourtFee || 0),
            paidAmount: Number(formData.paidAmount || 0),
            bankName: formData.bankName.trim() || undefined,
            bankAccount: formData.bankAccount.trim() || undefined,
            notes: formData.notes.trim() || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Không thể cập nhật thành viên');
      } else {
        // Thêm thành viên mới
        const res = await fetch('/api/members', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            quarterId: quarterId || undefined,
            name: formData.name.trim(),
            phone: formData.phone.trim(),
            fixedCourtFee: Number(formData.fixedCourtFee || 0),
            paidAmount: Number(formData.paidAmount || 0),
            bankName: formData.bankName.trim() || undefined,
            bankAccount: formData.bankAccount.trim() || undefined,
            notes: formData.notes.trim() || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Không thể thêm thành viên');
      }
      closeModal();
      await loadData();
    } catch (err: unknown) {
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteMember = async (m: MemberReport) => {
    if (isSelfMember(m)) {
      alert('Tài khoản đang đăng nhập không thể xóa chính nó');
      return;
    }
    if (!confirm(`Xác nhận xóa thành viên "${m.name}" (${m.phone}) khỏi quý?`)) return;
    try {
      const res = await fetch(`/api/members/${m.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể xóa thành viên');
      await loadData();
    } catch (err: unknown) {
      alert(getErrorMessage(err));
    }
  };

  const handleQuarterAction = async (action: 'SETTLE' | 'REOPEN' | 'CLOSE') => {
    if (!quarterId || !confirm(`Xác nhận thao tác ${action} cho ${quarterName}?`)) return;
    const reason = action === 'REOPEN' ? prompt('Lý do mở lại quyết toán quý:')?.trim() : undefined;
    if (action === 'REOPEN' && !reason) return;
    try {
      const response = await fetch(`/api/quarters/${quarterId}/settle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action === 'REOPEN' ? { action, reason } : { action }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Không thể cập nhật quý');
      await loadData();
    } catch (reasonValue: unknown) {
      alert(getErrorMessage(reasonValue));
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

  return (
    <div className="club-page club-members min-h-screen pb-24 sm:pb-12 bg-[#FBF9F5]">
      <Navbar user={currentUser} />

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Header with Title and Action */}
        <Reveal>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-[#1A1D20] tracking-tight">
                  Thành Viên & Công Nợ
                </h1>
                <Chip size="sm" variant="flat" className="bg-[#EFEAE0] text-[#24282D] font-bold text-[10px]">
                  {quarterName}
                </Chip>
              </div>
              <p className="text-xs sm:text-sm text-[#7E868F] mt-0.5">
                Quản lý thành viên cố định, theo dõi tỷ lệ tham gia, tiền đóng sân quý và công nợ
              </p>
            </div>

            <Button
              color="primary"
              size="md"
              startContent={<UserPlus size={16} />}
              onPress={openCreateModal}
              className="font-bold rounded-xl shadow-xs bg-[#24282D] text-[#FBF9F5] hover:bg-[#353A42] self-start sm:self-auto"
            >
              Thêm thành viên
            </Button>
          </div>
        </Reveal>

        {/* Action Bar (Export, Settle, Reopen) */}
        {!loading && !error && (
          <Reveal delay={0.03} className="flex flex-wrap items-center gap-2">
            {quarterId && (
              <>
                <Button
                  as="a"
                  href={`/api/quarters/${quarterId}/export?format=csv`}
                  size="sm"
                  variant="flat"
                  className="font-bold rounded-xl bg-white border border-[#EAE5DC] text-[#24282D]"
                >
                  Xuất Excel (CSV)
                </Button>
                <Button
                  as="a"
                  href={`/api/quarters/${quarterId}/export?format=pdf`}
                  size="sm"
                  variant="flat"
                  className="font-bold rounded-xl bg-white border border-[#EAE5DC] text-[#24282D]"
                >
                  Xuất PDF
                </Button>
              </>
            )}
            {quarterStatus === 'ACTIVE' && quarterId && (
              <Button
                size="sm"
                color="primary"
                className="font-bold rounded-xl bg-[#24282D] text-[#FBF9F5]"
                onPress={() => handleQuarterAction('SETTLE')}
              >
                Quyết toán quý
              </Button>
            )}
            {quarterStatus === 'SETTLED' && quarterId && (
              <>
                <Button
                  size="sm"
                  color="success"
                  className="font-bold rounded-xl"
                  onPress={() => handleQuarterAction('CLOSE')}
                >
                  Đóng quý
                </Button>
                <Button
                  size="sm"
                  color="warning"
                  variant="flat"
                  className="font-bold rounded-xl"
                  onPress={() => handleQuarterAction('REOPEN')}
                >
                  Mở lại
                </Button>
              </>
            )}
          </Reveal>
        )}

        {/* Filter Controls & Search */}
        {!loading && !error && members.length > 0 && (
          <Reveal delay={0.06} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <MorphFilterTabs<MemberFilter>
              tabs={filterTabs}
              activeTab={filter}
              onTabChange={setFilter}
              layoutId="members-filter-pill"
            />

            <Input
              size="sm"
              placeholder="Tìm theo tên, SĐT..."
              value={searchQuery}
              onValueChange={setSearchQuery}
              isClearable
              variant="bordered"
              radius="lg"
              startContent={<Search size={14} className="text-[#8C939B]" />}
              className="w-full sm:w-60"
              classNames={{
                inputWrapper: 'bg-white border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
              }}
            />
          </Reveal>
        )}

        {/* Members List */}
        <Reveal delay={0.1} className="space-y-3">
          {loading && (
            <div className="club-state-panel">
              <LoaderCircle className="animate-spin" size={20} /> Đang tải thành viên…
            </div>
          )}
          {error && (
            <div className="club-state-panel club-state-error">
              <AlertCircle size={20} /> {error}
            </div>
          )}

          <StaggerContainer className="space-y-3">
            {!loading && !error && filteredMembers.map((m) => {
              const netDebt = m.netDebt ?? 0;
              const isSelf = isSelfMember(m);

              return (
                <StaggerItem key={m.id}>
                  <InteractiveCard
                    className={`bg-white p-4 sm:p-5 rounded-2xl border shadow-xs transition ${
                      isSelf ? 'border-[#24282D] ring-2 ring-[#24282D]/10' : 'border-[#EAE5DC]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-xl bg-[#F5F2EC] text-[#24282D] border border-[#E8E2D6] flex items-center justify-center font-black text-base shadow-xs">
                          {m.name.slice(0, 1)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-[#1A1D20] text-sm">{m.name}</span>
                            {isSelf && (
                              <Chip size="sm" variant="flat" className="h-4 text-[10px] font-bold bg-[#EBF2ED] text-[#2A4B3A]">
                                Bạn
                              </Chip>
                            )}
                            <Chip size="sm" variant="flat" className="h-4 text-[10px] font-medium capitalize bg-[#EFEAE0] text-[#5A626A]">
                              {m.role.toLowerCase()}
                            </Chip>
                          </div>
                          <span className="text-xs text-[#7E868F] mt-0.5 block">
                            {m.phone} • Tiền sân quý: <strong>{formatMoney(m.fixedCourtFee)}</strong> (Đã nộp: {formatMoney(m.paidCourtFee)})
                          </span>
                          {m.bankAccount && (
                            <span className="text-[11px] text-[#8C939B] mt-0.5 block">
                              Ngân hàng: {m.bankName || 'STK'} • {m.bankAccount}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Chỉ số tham gia & Thao tác */}
                      <div className="flex items-center justify-between sm:justify-end gap-4 text-xs">
                        <div className="flex items-center gap-3 sm:gap-4">
                          <div className="text-center sm:text-right">
                            <span className="text-[#8C939B] block text-[11px]">Tham gia</span>
                            <span className="font-extrabold text-[#3D6852]">{m.attendedCount} buổi</span>
                          </div>

                          <div className="text-center sm:text-right">
                            <span className="text-[#8C939B] block text-[11px]">Nghỉ hợp lệ</span>
                            <span className="font-extrabold text-[#4D5A68]">{m.absentValidCount} buổi</span>
                            {m.estimatedQuarterRefund > 0 && (
                              <span className="text-[10px] text-[#4D5A68] font-semibold block">
                                Hoàn {formatMoneyShort(m.estimatedQuarterRefund)}
                              </span>
                            )}
                          </div>

                          <div className="text-center sm:text-right">
                            <span className="text-[#8C939B] block text-[11px]">Nghỉ muộn</span>
                            <span className="font-extrabold text-[#9B3D3D]">{m.absentLateCount} buổi</span>
                          </div>
                        </div>

                        {/* Nút sửa / xóa dùng HeroUI Button với Tooltip */}
                        {!isSelf && (
                          <div className="flex items-center gap-1 border-l border-[#EAE5DC] pl-3">
                            <Tooltip content="Sửa thông tin" closeDelay={0}>
                              <Button
                                isIconOnly
                                size="sm"
                                variant="light"
                                onPress={() => openEditModal(m)}
                                className="rounded-lg text-[#7E868F] hover:text-[#1A1D20] min-w-8 w-8 h-8"
                                aria-label="Sửa thông tin"
                              >
                                <Pencil size={15} />
                              </Button>
                            </Tooltip>
                            <Tooltip content="Xóa khỏi quý" color="danger" closeDelay={0}>
                              <Button
                                isIconOnly
                                size="sm"
                                variant="light"
                                color="danger"
                                onPress={() => handleDeleteMember(m)}
                                className="rounded-lg min-w-8 w-8 h-8"
                                aria-label="Xóa khỏi quý"
                              >
                                <Trash2 size={15} />
                              </Button>
                            </Tooltip>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 pt-3.5 border-t border-[#EAE5DC] flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-4">
                        <div>
                          <span className="text-[#8C939B] block text-[11px]">Nghĩa vụ sân thực tế</span>
                          <span className="font-bold text-[#4B5259]">
                            {formatMoney(m.actualQuarterObligation ?? 0)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#8C939B] block text-[11px]">Nợ các buổi</span>
                          <span className="font-bold text-[#4B5259]">
                            {formatMoney(m.totalSessionDebt ?? 0)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#8C939B] block text-[11px]">Đã ứng cho nhóm</span>
                          <span className="font-bold text-[#546577]">
                            +{formatMoney(m.totalAdvanced ?? 0)}
                          </span>
                        </div>
                      </div>

                      <div>
                        {netDebt > 0 ? (
                          <Chip size="sm" color="danger" variant="flat" className="font-bold bg-[#FDF4F4] text-[#9B3D3D] border border-[#F1CECE]">
                            <span className="flex items-center gap-1">
                              <ArrowUpRight size={13} />
                              <span>Cần nộp: {formatMoney(netDebt)}</span>
                            </span>
                          </Chip>
                        ) : netDebt < 0 ? (
                          <Chip size="sm" color="success" variant="flat" className="font-bold bg-[#EBF2ED] text-[#2A4B3A] border border-[#CCE0D2]">
                            <span className="flex items-center gap-1">
                              <ArrowDownRight size={13} />
                              <span>Nhóm nợ lại: {formatMoney(Math.abs(netDebt))}</span>
                            </span>
                          </Chip>
                        ) : (
                          <span className="font-bold text-[#7E868F] flex items-center gap-1">
                            <CheckCircle2 size={13} className="text-[#3D6852]" />
                            <span>Đã hoàn tất</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </InteractiveCard>
                </StaggerItem>
              );
            })}
          </StaggerContainer>

          {/* Giao diện trống (Empty state) */}
          {!loading && !error && members.length === 0 && (
            <div className="bg-white rounded-2xl border border-dashed border-[#DDD7CC] p-10 text-center space-y-4 shadow-none">
              <div className="w-14 h-14 bg-[#F5F2EC] text-[#24282D] rounded-xl flex items-center justify-center mx-auto shadow-xs">
                <Users size={28} />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-[#1A1D20] text-base">Chưa có thành viên nào trong quý</h3>
                <p className="text-xs text-[#7E868F] max-w-sm mx-auto">
                  Thêm thành viên cố định để tự động điểm danh, phân bổ tiền sân quý và theo dõi công nợ từng buổi đánh.
                </p>
              </div>
              <Button
                color="primary"
                className="font-bold rounded-xl bg-[#24282D] text-[#FBF9F5] shadow-xs inline-flex items-center gap-2"
                onPress={openCreateModal}
              >
                <UserPlus size={16} />
                <span>Thêm thành viên đầu tiên</span>
              </Button>
            </div>
          )}
        </Reveal>
      </main>

      {/* HeroUI Modal Thêm / Sửa Thành Viên */}
      <Modal
        isOpen={showModal}
        onClose={closeModal}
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
            <>
              <ModalHeader className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F5F2EC] text-[#24282D] flex items-center justify-center font-bold border border-[#E8E2D6]">
                  {editingMember ? <Pencil size={18} /> : <UserPlus size={18} />}
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#1A1D20]">
                    {editingMember ? 'Sửa thông tin thành viên' : 'Thêm thành viên mới'}
                  </h3>
                  <p className="text-xs text-[#7E868F] font-normal">
                    {editingMember ? `Cập nhật thành viên trong ${quarterName}` : `Gia nhập vào ${quarterName}`}
                  </p>
                </div>
              </ModalHeader>

              <ModalBody className="gap-4">
                {formError && (
                  <div className="p-3 bg-[#FDF4F4] border border-[#F1CECE] text-[#9B3D3D] rounded-xl text-xs flex items-center gap-2">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <form id="member-modal-form" onSubmit={handleSubmit} className="space-y-4">
                  <Input
                    type="text"
                    label="Họ và tên"
                    labelPlacement="outside"
                    isRequired
                    placeholder="Ví dụ: Nguyễn Văn An"
                    value={formData.name}
                    onValueChange={(val) => setFormData({ ...formData, name: val })}
                    variant="bordered"
                    radius="lg"
                    classNames={{
                      inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                      label: 'text-xs font-bold text-[#4B5259]',
                    }}
                  />

                  <Input
                    type="tel"
                    label="Số điện thoại"
                    labelPlacement="outside"
                    isRequired
                    placeholder="Ví dụ: 0912345678"
                    value={formData.phone}
                    onValueChange={(val) => setFormData({ ...formData, phone: val })}
                    variant="bordered"
                    radius="lg"
                    startContent={<Phone size={16} className="text-[#8C939B]" />}
                    classNames={{
                      inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                      label: 'text-xs font-bold text-[#4B5259]',
                    }}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      type="number"
                      label="Tiền sân quý (VNĐ)"
                      labelPlacement="outside"
                      min={0}
                      step={1000}
                      placeholder="0"
                      value={formData.fixedCourtFee ? String(formData.fixedCourtFee) : ''}
                      onValueChange={(val) => setFormData({ ...formData, fixedCourtFee: Number(val) || 0 })}
                      variant="bordered"
                      radius="lg"
                      startContent={<DollarSign size={16} className="text-[#8C939B]" />}
                      classNames={{
                        inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                        label: 'text-xs font-bold text-[#4B5259]',
                      }}
                    />

                    <Input
                      type="number"
                      label="Tiền đã nộp (VNĐ)"
                      labelPlacement="outside"
                      min={0}
                      step={1000}
                      placeholder="0"
                      value={formData.paidAmount ? String(formData.paidAmount) : ''}
                      onValueChange={(val) => setFormData({ ...formData, paidAmount: Number(val) || 0 })}
                      variant="bordered"
                      radius="lg"
                      startContent={<DollarSign size={16} className="text-[#8C939B]" />}
                      classNames={{
                        inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                        label: 'text-xs font-bold text-[#4B5259]',
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      type="text"
                      label="Ngân hàng (Tùy chọn)"
                      labelPlacement="outside"
                      placeholder="MBBank, VCB..."
                      value={formData.bankName}
                      onValueChange={(val) => setFormData({ ...formData, bankName: val })}
                      variant="bordered"
                      radius="lg"
                      startContent={<Building2 size={16} className="text-[#8C939B]" />}
                      classNames={{
                        inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                        label: 'text-xs font-bold text-[#4B5259]',
                      }}
                    />

                    <Input
                      type="text"
                      label="Số tài khoản (Tùy chọn)"
                      labelPlacement="outside"
                      placeholder="Số tài khoản nhận hoàn tiền"
                      value={formData.bankAccount}
                      onValueChange={(val) => setFormData({ ...formData, bankAccount: val })}
                      variant="bordered"
                      radius="lg"
                      startContent={<CreditCard size={16} className="text-[#8C939B]" />}
                      classNames={{
                        inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                        label: 'text-xs font-bold text-[#4B5259]',
                      }}
                    />
                  </div>

                  <Textarea
                    label="Ghi chú"
                    labelPlacement="outside"
                    placeholder="Ghi chú về thành viên (trình độ, thói quen...)"
                    value={formData.notes}
                    onValueChange={(val) => setFormData({ ...formData, notes: val })}
                    variant="bordered"
                    radius="lg"
                    minRows={2}
                    classNames={{
                      inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                      label: 'text-xs font-bold text-[#4B5259]',
                    }}
                  />
                </form>
              </ModalBody>

              <ModalFooter>
                <Button
                  variant="light"
                  onPress={closeModal}
                  className="font-semibold text-[#6B7280]"
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  form="member-modal-form"
                  color="primary"
                  isLoading={submitting}
                  className="font-bold rounded-xl bg-[#24282D] text-[#FBF9F5] shadow-xs"
                >
                  {submitting ? 'Đang lưu...' : editingMember ? 'Lưu thay đổi' : 'Thêm thành viên'}
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </div>
  );
}
