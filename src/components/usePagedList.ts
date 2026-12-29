'use client';

import { useCallback, useState } from 'react';
import { requestJson } from '@/components/quarters/api';
import { useLatest } from '@/components/treasury/useLatest';
import type { Pagination } from '@/lib/pagination';

export function usePagedList<T extends { pagination: Pagination }>(url: string | null) {
  const [picked, setPicked] = useState<{ url: string | null; page: number }>({ url: null, page: 1 });
  const page = picked.url === url ? picked.page : 1;
  const requestUrl = url === null ? null : `${url}${url.includes('?') ? '&' : '?'}page=${page}`;

  const load = useCallback(async () => ({
    requestUrl,
    body: await requestJson<T>(requestUrl!),
  }), [requestUrl]);
  const { data, error, reload } = useLatest(requestUrl === null ? null : load);

  return {
    data: data?.body ?? null,
    error,
    loading: requestUrl !== null && !error && data?.requestUrl !== requestUrl,
    setPage: (next: number) => setPicked({ url, page: next }),
    reload,
  };
}
