'use client';

import { useState } from 'react';
import { getErrorMessage } from '@/lib/errors';
import type { Session } from '@/lib/types';
import type { CostChange, Stamp } from './costs';

export const newStamp = (): Stamp => ({
  newId: () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  now: new Date().toISOString(),
});

export function useSaveCosts(sessionId: string) {
  const [saving, setSaving] = useState(false);

  const save = async (change: (session: Session) => CostChange): Promise<string> => {
    setSaving(true);
    try {
      const current = await fetch(`/api/sessions/${sessionId}`);
      const currentBody = await current.json();
      if (!current.ok) throw new Error(currentBody.error);

      const response = await fetch(`/api/sessions/${sessionId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(change(currentBody.session)),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      return '';
    } catch (reason: unknown) {
      return getErrorMessage(reason);
    } finally {
      setSaving(false);
    }
  };

  return { saving, save };
}
