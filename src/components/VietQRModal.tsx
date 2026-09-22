'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Button,
} from '@heroui/react';
import { Copy, Check, QrCode, LoaderCircle } from 'lucide-react';
import { formatMoney } from '@/lib/calculations';

interface VietQRModalProps {
  isOpen: boolean;
  onClose: () => void;
  payerName: string;
  amount: number;
  description: string;
  paymentId?: string;
}

type QrData = { vietQrUrl: string; accountNo: string; accountName: string; amount: number; description: string; bankId?: string };

export function VietQRModal({ isOpen, onClose, payerName, amount, description, paymentId }: VietQRModalProps) {
  const [copiedAcc, setCopiedAcc] = useState(false);
  const [copiedDesc, setCopiedDesc] = useState(false);
  const [qrData, setQrData] = useState<QrData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const params = new URLSearchParams({ description });
    if (paymentId) params.set('paymentId', paymentId);
    else params.set('amount', String(amount));
    fetch(`/api/vietqr?${params}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Không thể tạo VietQR');
        if (active) {
          setError('');
          setQrData(data);
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setQrData(null);
          setError(reason instanceof Error ? reason.message : 'Không thể tạo VietQR');
        }
      });
    return () => { active = false; };
  }, [amount, description, isOpen, paymentId]);

  const copyToClipboard = (text: string, type: 'acc' | 'desc') => {
    navigator.clipboard.writeText(text);
    if (type === 'acc') {
      setCopiedAcc(true);
      setTimeout(() => setCopiedAcc(false), 2000);
    } else {
      setCopiedDesc(true);
      setTimeout(() => setCopiedDesc(false), 2000);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      placement="center"
      backdrop="blur"
      size="sm"
      classNames={{
        base: 'bg-white rounded-2xl border border-[#EAE5DC] shadow-2xl overflow-hidden',
        header: 'border-b border-[#EAE5DC] py-4 px-6',
        body: 'py-5 px-6',
        footer: 'border-t border-[#EAE5DC] py-3.5 px-6',
      }}
    >
      <ModalContent>
        {() => (
          <>
            <ModalHeader className="flex items-center gap-2.5">
              <div className="p-2 bg-[#F5F2EC] text-[#24282D] rounded-xl border border-[#E8E2D6]">
                <QrCode size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#1A1D20]">Quét mã VietQR 1-chạm</h3>
                <p className="text-[11px] text-[#7E868F] font-normal">Tự động điền số tiền & nội dung</p>
              </div>
            </ModalHeader>

            <ModalBody className="gap-3">
              {/* Image Preview with motion */}
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.3 }}
                className="bg-[#FAF8F5] p-2.5 rounded-xl border border-[#EAE5DC] flex flex-col items-center"
              >
                {!qrData && !error && <LoaderCircle className="animate-spin my-20 text-[#24282D]" size={28} />}
                {error && <p className="my-16 text-sm text-[#9B3D3D] font-semibold text-center">{error}</p>}
                {qrData && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={qrData.vietQrUrl}
                    alt="VietQR Napas 247"
                    className="w-full max-h-56 object-contain rounded-lg"
                  />
                )}
              </motion.div>

              {/* Info Blocks */}
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between p-3 bg-[#F5F2EC] rounded-xl border border-[#E8E2D6]">
                  <div>
                    <span className="text-[#6B7280] block text-[10px] font-semibold">Người thanh toán</span>
                    <span className="font-bold text-[#1A1D20] text-sm">{payerName}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[#6B7280] block text-[10px] font-semibold">Số tiền cần chuyển</span>
                    <span className="font-black text-[#1A1D20] text-base">{formatMoney(qrData?.amount || amount)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between p-2.5 bg-[#FAF8F5] rounded-xl border border-[#EAE5DC]">
                  <div className="space-y-0.5">
                    <span className="text-[#8C939B] block text-[10px]">Tài khoản {qrData?.bankId ? qrData.bankId : 'ngân hàng'}</span>
                    <span className="font-mono font-bold text-[#1A1D20] text-xs">
                      {qrData?.accountNo || 'Đang tải...'} ({qrData?.accountName || 'VietQR'})
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="flat"
                    onPress={() => qrData && copyToClipboard(qrData.accountNo, 'acc')}
                    isDisabled={!qrData}
                    className={`h-7 text-[11px] font-semibold rounded-lg ${
                      copiedAcc ? 'bg-[#EBF2ED] text-[#2A4B3A]' : 'bg-[#EFEAE0] text-[#24282D]'
                    }`}
                    startContent={copiedAcc ? <Check size={13} /> : <Copy size={13} />}
                  >
                    {copiedAcc ? 'Đã chép' : 'Chép STK'}
                  </Button>
                </div>

                <div className="flex items-center justify-between p-2.5 bg-[#FAF8F5] rounded-xl border border-[#EAE5DC]">
                  <div className="space-y-0.5">
                    <span className="text-[#8C939B] block text-[10px]">Nội dung chuyển khoản</span>
                    <span className="font-medium text-[#1A1D20] text-xs">{qrData?.description || description}</span>
                  </div>
                  <Button
                    size="sm"
                    variant="flat"
                    onPress={() => qrData && copyToClipboard(qrData.description, 'desc')}
                    isDisabled={!qrData}
                    className={`h-7 text-[11px] font-semibold rounded-lg ${
                      copiedDesc ? 'bg-[#EBF2ED] text-[#2A4B3A]' : 'bg-[#EFEAE0] text-[#24282D]'
                    }`}
                    startContent={copiedDesc ? <Check size={13} /> : <Copy size={13} />}
                  >
                    {copiedDesc ? 'Đã chép' : 'Chép'}
                  </Button>
                </div>
              </div>
            </ModalBody>

            <ModalFooter>
              <Button
                color="primary"
                variant="solid"
                onPress={onClose}
                className="w-full font-bold rounded-xl shadow-xs bg-[#24282D] text-[#FBF9F5] hover:bg-[#353A42]"
              >
                Đã hoàn tất
              </Button>
            </ModalFooter>
          </>
        )}
      </ModalContent>
    </Modal>
  );
}
