'use client';

import React, { useEffect, useState } from 'react';
import { FormPage } from '@/components/FormPage';
import { addToast } from '@heroui/react';
import { GeneratePreviewSkeleton } from '@/components/skeletons';
import { Metric } from '@/components/ui';
import { formatMoney } from '@/lib/calculations';
import { getErrorMessage } from '@/lib/errors';
import { LABELS } from '@/lib/labels';
import type { SkipReason } from '@/lib/schedule-dates';
import { ApiError, requestJson, useSubmit } from './api';
import { formatDayMonth, formatSessionDate, groupSkipped, SKIP_LABELS } from './quarter-format';

type Preview = {
  dates: Array<{ date: string; scheduleId: string; startTime: string; endTime: string; courtCost: number }>;
  skipped: Array<{ date: string; reason: SkipReason }>;
  totalCourtCost: number;
  suggestedFeePerMember: number;
};

export function GenerateForm({ quarterId, onClose, reload }: {
  quarterId: string;
  onClose: () => void;
  reload: () => Promise<void>;
}) {
  const url = `/api/quarters/${quarterId}/generate-sessions`;
  const [preview, setPreview] = useState<Preview | null>(null);
  const [loadError, setLoadError] = useState('');
  const { saving, error, submit } = useSubmit(reload);

  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(() => {
      requestJson<Preview>(url, 'POST', { dryRun: true })
        .then((data) => {
          if (active) setPreview(data);
        })
        .catch(async (reason: unknown) => {
          if (active) setLoadError(getErrorMessage(reason));
          if (reason instanceof ApiError && reason.status === 409) await reload();
        });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [url, reload]);

  const count = preview?.dates.length ?? 0;
  const hasSkipped = Boolean(preview?.skipped.length);

  const generate = () => submit(async () => {
    const result = await requestJson<Preview>(url, 'POST', { dryRun: false });
    addToast({ title: LABELS.sessionsCreated(result.dates.length), color: 'success' });
    onClose();
  });

  return (
    <FormPage
      title={LABELS.generateSessions}
      error={error || loadError}
      saving={saving}
      canSave={count > 0}
      hideSave={count === 0}
      saveLabel={LABELS.createSessions(count)}
      onClose={onClose}
      onSave={generate}
    >
      {!preview && !loadError && <GeneratePreviewSkeleton />}
      {preview && (
        <div className="space-y-4 text-sm">
          {count === 0 ? (
            <p className="text-muted">{LABELS.nothingToGenerate}</p>
          ) : (
            <dl className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
              <Metric label={LABELS.willCreate} value={LABELS.sessionCount(count)} />
              <Metric label={LABELS.totalCourtCost} value={formatMoney(preview.totalCourtCost)} />
              {preview.suggestedFeePerMember > 0 && (
                <Metric label={LABELS.suggestedFee} value={formatMoney(preview.suggestedFeePerMember)} />
              )}
            </dl>
          )}
          <div className={count > 0 && hasSkipped ? 'grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]' : 'min-w-0 empty:hidden'}>
            {count > 0 && (
              <ul className="min-w-0 divide-y divide-line border-t border-line">
                {preview.dates.map((item) => (
                  <li key={`${item.scheduleId}-${item.date}`} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-2 tabular-nums sm:grid-cols-3">
                    <span className="col-start-1 row-start-1 min-w-0 font-medium text-ink">{formatSessionDate(item.date)}</span>
                    <span className="col-start-1 row-start-2 text-xs text-muted sm:col-start-2 sm:row-start-1">
                      {item.startTime} - {item.endTime}
                    </span>
                    <span className="col-start-2 row-span-2 row-start-1 text-right font-medium text-ink sm:col-start-3 sm:row-span-1 sm:row-start-1">{formatMoney(item.courtCost)}</span>
                  </li>
                ))}
              </ul>
            )}
            {hasSkipped && (
              <div className="min-w-0 space-y-2 border-t border-line pt-2">
                <h3 className="text-sm font-semibold text-ink">{LABELS.skipped}</h3>
                <dl className="space-y-2">
                  {groupSkipped(preview.skipped).map((group) => (
                    <div key={group.reason}>
                      <dt className="text-xs font-medium text-muted">{SKIP_LABELS[group.reason]}</dt>
                      <dd className="text-ink tabular-nums [overflow-wrap:anywhere]">{group.dates.map(formatDayMonth).join(', ')}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>
      )}
    </FormPage>
  );
}
