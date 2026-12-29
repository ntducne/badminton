'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '@/lib/errors';

export function useLatest<T>(loader: (() => Promise<T>) | null) {
  const [state, setState] = useState<{ loader: (() => Promise<T>) | null; data: T | null; error: string }>({
    loader: null,
    data: null,
    error: '',
  });
  const latest = useRef(loader);
  const sequence = useRef(0);

  const reload = useCallback(async () => {
    const current = latest.current;
    if (!current) return;
    const ticket = ++sequence.current;
    try {
      const data = await current();
      if (ticket === sequence.current) setState({ loader: current, data, error: '' });
    } catch (reason: unknown) {
      if (ticket === sequence.current) {
        setState((previous) => ({ loader: current, data: previous.data, error: getErrorMessage(reason) }));
      }
    }
  }, []);

  useEffect(() => {
    latest.current = loader;
    const timeout = window.setTimeout(() => void reload(), 0);
    return () => window.clearTimeout(timeout);
  }, [loader, reload]);

  return { data: state.data, error: state.loader === loader ? state.error : '', reload };
}
