'use client';

import { useRef, useState } from 'react';
import { addToast } from '@heroui/react';
import { getErrorMessage } from '@/lib/errors';

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
  }
}

export async function requestJson<T>(url: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(data.error || getErrorMessage(null), response.status);
  return data as T;
}

export function useSubmit(onConflict: () => Promise<unknown>) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);

  const submit = async (task: () => Promise<void>, toast = false) => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      await task();
    } catch (reason: unknown) {
      if (toast) addToast({ title: getErrorMessage(reason), color: 'danger' });
      else setError(getErrorMessage(reason));
      if (reason instanceof ApiError && reason.status === 409) await onConflict();
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  return { saving, error, submit };
}
