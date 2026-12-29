'use client';

import { addToast } from '@heroui/react';
import { getErrorMessage } from '@/lib/errors';
import type { Confirm } from './confirm';

export function useSettleSession(sessionId: string, confirm: Confirm, onDone: () => Promise<void>) {
  return async (action: 'SETTLE' | 'REOPEN') => {
    const result = await confirm(action === 'SETTLE'
      ? {
        message: 'Xác nhận quyết toán? Tồn kho sẽ được trừ và các khoản phải thu/phải trả sẽ được tạo; quỹ chỉ thay đổi khi xác nhận thanh toán.',
      }
      : {
        message: 'Xác nhận Mở lại buổi đánh? Thay đổi sẽ được ghi vào nhật ký kiểm toán (Audit Log).',
        reasonLabel: 'Nhập lý do mở lại buổi đánh (bắt buộc):',
        tone: 'warning',
      });
    if (!result.confirmed) return;

    const notes = action === 'REOPEN' ? result.reason : undefined;
    if (action === 'REOPEN' && !notes) return;

    try {
      const res = await fetch(`/api/sessions/${sessionId}/settle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, notes }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      addToast({ title: data.message, color: 'success' });
      await onDone();
    } catch (err: unknown) {
      addToast({ title: getErrorMessage(err), color: 'danger' });
    }
  };
}
