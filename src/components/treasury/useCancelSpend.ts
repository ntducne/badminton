'use client';

import { requestJson, useSubmit } from '@/components/quarters/api';
import type { Confirm } from '@/components/confirm';
import { LABELS } from '@/lib/labels';
import type { SpendRecord } from '@/lib/types';

export function useCancelSpend(endpoint: string, confirm: Confirm, reload: () => Promise<unknown>) {
  const { saving, submit } = useSubmit(reload);

  const cancel = async (record: SpendRecord, name: string) => {
    const { confirmed, reason } = await confirm({
      message: LABELS.confirmCancelRecord(name),
      reasonLabel: LABELS.cancelReason,
      tone: 'danger',
    });
    if (!confirmed) return;
    await submit(async () => {
      await requestJson(`${endpoint}/${record.id}`, 'DELETE', { version: record.version, reason });
      await reload();
    }, true);
  };

  return { cancelling: saving, cancel };
}
