'use client';

import { addToast } from '@heroui/react';
import { getErrorMessage } from '@/lib/errors';
import type { Confirm } from './confirm';

export function useQuarterAction(quarterId: string, quarterName: string, confirm: Confirm, onDone: () => Promise<void>) {
  return async (action: 'SETTLE' | 'REOPEN' | 'CLOSE') => {
    if (!quarterId) return;
    const result = await confirm({
      message: `Xác nhận thao tác ${action} cho ${quarterName}?`,
      reasonLabel: action === 'REOPEN' ? 'Lý do mở lại quyết toán quý:' : undefined,
    });
    if (!result.confirmed) return;
    const reason = result.reason;
    if (action === 'REOPEN' && !reason) return;
    try {
      const response = await fetch(`/api/quarters/${quarterId}/settle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action === 'REOPEN' ? { action, reason } : { action }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Không thể cập nhật quý');
      await onDone();
    } catch (reasonValue: unknown) {
      addToast({ title: getErrorMessage(reasonValue), color: 'danger' });
    }
  };
}
