'use client';

import React, { use, useCallback } from 'react';
import { FormRoute } from '@/components/FormPage';
import { requestJson } from '@/components/quarters/api';
import { StockForm } from '@/components/shuttlecock/StockForm';
import type { ShuttlecockBatch } from '@/lib/types';

export default function StockFormPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = use(params);
  const action = use(searchParams).action;
  const load = useCallback(async () => {
    if (action !== 'DAMAGED' && action !== 'ADJUSTMENT') throw new Error('Hành động không hợp lệ');
    const { batch } = await requestJson<{ batch: ShuttlecockBatch }>(`/api/shuttle/${encodeURIComponent(id)}`);
    if (batch.cancelledAt) throw new Error('Không tìm thấy lô cầu');
    return { action, batch } as const;
  }, [id, action]);

  return (
    <FormRoute load={load} backHref="/shuttlecock">
      {(data, { close }) => <StockForm action={data.action} batch={data.batch} onClose={close} />}
    </FormRoute>
  );
}
