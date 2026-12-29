'use client';

import React, { use, useCallback, useState } from 'react';
import { SessionFormRoute } from '@/components/sessions/SessionForm';
import { SessionCostSkeleton } from '@/components/skeletons/sessions';
import { requestJson } from '@/components/quarters/api';
import { AdvanceForm } from '@/components/session-costs/AdvanceForm';
import type { CostChange } from '@/components/session-costs/costs';
import { ItemForm, type ItemTarget } from '@/components/session-costs/ItemForm';
import { ShuttleForm } from '@/components/session-costs/ShuttleForm';
import { useSaveCosts } from '@/components/session-costs/useSaveCosts';
import { isSessionMutable } from '@/lib/session-state';
import type { ExpenseAdvance, Session } from '@/lib/types';

type Target =
  | ItemTarget
  | { kind: 'shuttle'; item?: Session['shuttleUsages'][number] }
  | { kind: 'advance'; item?: ExpenseAdvance };

function findTarget(session: Session, kind: string, itemId: string): Target | null {
  const isNew = itemId === 'new';
  const find = <T extends { id: string }>(items: T[] | undefined) => items?.find((item) => item.id === itemId);
  let target: Target;
  if (kind === 'drink') target = { kind, item: find(session.drinks) };
  else if (kind === 'expense') {
    target = { kind, item: find(session.expenses?.filter((expense) => expense.category === 'OTHER')) };
  } else if (kind === 'shuttle') target = { kind, item: find(session.shuttleUsages) };
  else if (kind === 'advance') {
    target = { kind, item: find(session.advances?.filter((advance) => !advance.expenseId)) };
  } else return null;
  if (isNew) return { kind: target.kind };
  return target.item ? target : null;
}

function CostForm({ session, target, onClose }: { session: Session; target: Target; onClose: () => void }) {
  const [error, setError] = useState('');
  const { saving, save } = useSaveCosts(session.id);

  const handleSave = async (change: (current: Session) => CostChange) => {
    setError('');
    const failure = await save(change);
    if (failure) {
      setError(failure);
      return;
    }
    onClose();
  };

  const formProps = { session, error, saving, onClose, onSave: handleSave };

  if (target.kind === 'shuttle') return <ShuttleForm {...formProps} usage={target.item} />;
  if (target.kind === 'advance') return <AdvanceForm {...formProps} advance={target.item} />;
  return <ItemForm {...formProps} target={target} />;
}

export default function SessionCostPage({ params }: {
  params: Promise<{ id: string; kind: string; itemId: string }>;
}) {
  const { id, kind, itemId } = use(params);
  const load = useCallback(async () => {
    const { session } = await requestJson<{ session: Session }>(`/api/sessions/${id}`);
    const target = findTarget(session, kind, decodeURIComponent(itemId));
    if (!target) throw new Error('Không tìm thấy buổi đánh');
    if (!isSessionMutable(session)) throw new Error('Buổi đã khóa hoặc quyết toán; hãy mở lại trước khi chỉnh sửa');
    return { session, target };
  }, [id, kind, itemId]);

  return (
    <SessionFormRoute load={load} skeleton={<SessionCostSkeleton kind={kind} />} backHref={`/sessions/${id}?tab=expenses`}>
      {({ session, target }, close) => <CostForm session={session} target={target} onClose={close} />}
    </SessionFormRoute>
  );
}
