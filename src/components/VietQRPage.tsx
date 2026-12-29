'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { Button } from '@heroui/react';
import { ArrowLeft, Check, Copy } from 'lucide-react';
import { qrLayoutClass } from '@/components/sessions/layout';
import { SessionQrBone } from '@/components/skeletons/sessions';
import { flatButtonClass, iconSize, quietButtonClass } from '@/components/styles';
import { Alert, PageHeader, Panel } from '@/components/ui';
import { formatMoney } from '@/lib/calculations';

interface VietQRPageProps {
  onClose: () => void;
  payerName: string;
  amount: number;
  description: string;
  paymentId?: string;
  sessionId?: string;
  payerParticipantId?: string;
}

type QrData = { vietQrUrl: string; accountNo: string; accountName: string; amount: number; description: string; bankId?: string };

export function VietQRPage({ onClose, payerName, amount, description, paymentId, sessionId, payerParticipantId }: VietQRPageProps) {
  const [copiedAcc, setCopiedAcc] = useState(false);
  const [copiedDesc, setCopiedDesc] = useState(false);
  const [qrData, setQrData] = useState<QrData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ description });
    if (sessionId && payerParticipantId) {
      params.set('sessionId', sessionId);
      params.set('payerParticipantId', payerParticipantId);
    } else if (paymentId) params.set('paymentId', paymentId);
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
  }, [amount, description, paymentId, payerParticipantId, sessionId]);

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
    <>
      <Button
        onPress={onClose}
        startContent={<ArrowLeft size={iconSize} />}
        className={`${quietButtonClass} -ml-2 w-fit px-2`}
      >
        Đã hoàn tất
      </Button>
      <PageHeader title="Quét mã VietQR 1-chạm" description="Tự động điền số tiền & nội dung" />
      <Panel>
        <div className={qrLayoutClass}>
          <dl className="grid min-w-0 grid-cols-2 gap-3 md:col-start-1 md:row-start-1">
            <div className="min-w-0 space-y-1">
              <dt className="text-xs font-medium text-muted">Người thanh toán</dt>
              <dd className="text-sm font-semibold [overflow-wrap:anywhere]">{payerName}</dd>
            </div>
            <div className="min-w-0 space-y-1 text-right md:text-left">
              <dt className="text-xs font-medium text-muted">Số tiền cần chuyển</dt>
              <dd className="text-xl font-semibold tracking-tight tabular-nums [overflow-wrap:anywhere]">
                {formatMoney(qrData?.amount || amount)}
              </dd>
            </div>
          </dl>

          <div className="min-w-0 md:col-start-2 md:row-span-2 md:row-start-1">
            {error ? (
              <Alert tone="danger">{error}</Alert>
            ) : qrData ? (
              <Image
                src={qrData.vietQrUrl}
                alt="VietQR Napas 247"
                width={240}
                height={240}
                unoptimized
                className="mx-auto h-auto w-full max-w-60 rounded-lg bg-white object-contain"
              />
            ) : <SessionQrBone />}
          </div>

          <div className="min-w-0 divide-y divide-line border-t border-line md:col-start-1 md:row-start-2">
            <div className="flex min-w-0 items-center justify-between gap-2.5 py-2.5">
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-medium text-muted">Tài khoản {qrData?.bankId ? qrData.bankId : 'ngân hàng'}</p>
                <p className="text-sm font-semibold tabular-nums [overflow-wrap:anywhere]">
                  {qrData?.accountNo || 'Đang tải...'} ({qrData?.accountName || 'VietQR'})
                </p>
              </div>
              <Button
                onPress={() => qrData && copyToClipboard(qrData.accountNo, 'acc')}
                isDisabled={!qrData}
                className={`${flatButtonClass} shrink-0 ${copiedAcc ? 'bg-accent-soft! text-accent!' : ''}`}
                startContent={copiedAcc ? <Check size={iconSize} /> : <Copy size={iconSize} />}
              >
                {copiedAcc ? 'Đã chép' : 'Chép STK'}
              </Button>
            </div>
            <div className="flex min-w-0 items-center justify-between gap-2.5 pt-2.5">
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-medium text-muted">Nội dung chuyển khoản</p>
                <p className="text-sm font-medium tabular-nums [overflow-wrap:anywhere]">{qrData?.description || description}</p>
              </div>
              <Button
                onPress={() => qrData && copyToClipboard(qrData.description, 'desc')}
                isDisabled={!qrData}
                className={`${flatButtonClass} shrink-0 ${copiedDesc ? 'bg-accent-soft! text-accent!' : ''}`}
                startContent={copiedDesc ? <Check size={iconSize} /> : <Copy size={iconSize} />}
              >
                {copiedDesc ? 'Đã chép' : 'Chép'}
              </Button>
            </div>
          </div>
        </div>
      </Panel>
    </>
  );
}
