'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardBody, Chip, Accordion, AccordionItem } from '@heroui/react';
import { Navbar } from '@/components/Navbar';
import { Reveal, StaggerContainer, StaggerItem } from '@/components/motion';
import type { AuthSessionUser } from '@/lib/auth';
import type { AuditLog } from '@/lib/types';
import { AlertCircle, LoaderCircle, ScrollText, User, Clock, FileCode } from 'lucide-react';

export default function AuditPage() {
  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetch('/api/auth/me'), fetch('/api/audit')])
      .then(async ([userResponse, auditResponse]) => {
        const [userBody, auditBody] = await Promise.all([userResponse.json(), auditResponse.json()]);
        if (!auditResponse.ok) throw new Error(auditBody.error || 'Không thể tải audit');
        setUser(userBody.user || null);
        setLogs(auditBody.logs || []);
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Không thể tải audit'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="club-page min-h-screen pb-24 sm:pb-12 bg-[#FBF9F5]">
      <Navbar user={user} />

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-5">
        <Reveal>
          <div className="flex items-center gap-2">
            <ScrollText size={22} className="text-[#24282D]" />
            <h1 className="text-xl sm:text-2xl font-black text-[#1A1D20] tracking-tight">
              Nhật Ký Kiểm Toán
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#7E868F] mt-0.5">
            Lưu vết và kiểm soát toàn bộ các thay đổi nhạy cảm trong hệ thống
          </p>
        </Reveal>

        {loading && (
          <div className="club-state-panel">
            <LoaderCircle className="animate-spin" size={20} /> Đang tải audit log…
          </div>
        )}

        {error && (
          <div className="club-state-panel club-state-error">
            <AlertCircle size={20} /> {error}
          </div>
        )}

        {!loading && !error && logs.length === 0 && (
          <Card className="bg-white rounded-2xl border border-dashed border-[#DDD7CC] p-10 text-center shadow-none">
            <CardBody className="space-y-3 items-center">
              <div className="w-12 h-12 bg-[#F5F2EC] text-[#24282D] rounded-xl flex items-center justify-center">
                <ScrollText size={24} />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-[#1A1D20] text-sm">Chưa có nhật ký kiểm toán</h3>
                <p className="text-xs text-[#7E868F] max-w-sm mx-auto">
                  Mọi hành động quan trọng như sửa, xóa buổi đánh, xuất file hoặc đối soát quý sẽ được lưu vết tại đây.
                </p>
              </div>
            </CardBody>
          </Card>
        )}

        {!loading && !error && logs.length > 0 && (
          <StaggerContainer className="space-y-2.5">
            {logs.map((log) => (
              <StaggerItem key={log.id}>
                <Card className="p-4 bg-white rounded-xl border border-[#EAE5DC] shadow-xs hover:border-[#24282D] transition-colors duration-150">
                  <CardBody className="p-0 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <strong className="text-sm font-bold text-[#1A1D20] block">{log.action}</strong>
                        <p className="text-xs text-[#7E868F] mt-0.5">
                          Đối tượng: <span className="font-mono font-semibold text-[#4B5259]">{log.entityType}</span> • ID: <span className="font-mono text-[11px] text-[#8C939B]">{log.entityId}</span>
                        </p>
                      </div>
                      <Chip
                        size="sm"
                        variant="flat"
                        startContent={<User size={12} className="text-[#6B7280]" />}
                        className="bg-[#EFEAE0] text-[#24282D] font-bold text-[11px]"
                      >
                        {log.userName}
                      </Chip>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] text-[#8C939B]">
                      <Clock size={12} />
                      <span>{log.createdAt}</span>
                      <span>•</span>
                      <span>Request ID: {log.requestId || 'legacy'}</span>
                    </div>

                    {log.reason && (
                      <div className="p-2.5 bg-[#F5F2EC] rounded-lg text-xs text-[#4B5259] border border-[#EAE5DC]">
                        <strong>Lý do:</strong> {log.reason}
                      </div>
                    )}

                    {Boolean(log.oldData || log.newData) && (
                      <Accordion variant="light" className="px-0">
                        <AccordionItem
                          key="details"
                          aria-label="Chi tiết thay đổi"
                          title={
                            <span className="text-xs font-semibold text-[#6B7280] flex items-center gap-1.5">
                              <FileCode size={13} />
                              <span>Chi tiết thay đổi (Diff payload)</span>
                            </span>
                          }
                          classNames={{
                            trigger: 'py-1 px-0',
                            content: 'pt-1 pb-2',
                          }}
                        >
                          <pre className="p-3 bg-[#F5F2EC] rounded-lg overflow-auto text-[10px] font-mono text-[#24282D] border border-[#E8E2D6] max-h-60">
                            {JSON.stringify({ oldData: log.oldData, newData: log.newData }, null, 2)}
                          </pre>
                        </AccordionItem>
                      </Accordion>
                    )}
                  </CardBody>
                </Card>
              </StaggerItem>
            ))}
          </StaggerContainer>
        )}
      </main>
    </div>
  );
}
