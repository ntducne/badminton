import React from 'react';
import Image from 'next/image';
import { Progress } from '@heroui/react';
import { SummaryQrBone } from '@/components/skeletons/sessions';
import { Alert, Panel } from '@/components/ui';
import { formatMoneyThousand } from '@/lib/calculations';
import { LABELS } from '@/lib/labels';
import { summaryOverviewClass } from './layout';
import { thousands, type Summary } from './summary-format';

export type SharedQr = { url: string; account: string; error: string };

export function SummaryOverview({ counts, shuttles, pricing, qr }: Pick<Summary, 'counts' | 'shuttles' | 'pricing'> & { qr: SharedQr }) {
  const groupCount = counts.paidGroups + counts.unpaidGroups;

  return (
    <Panel>
      <div className={summaryOverviewClass}>
        <div className="min-w-0 space-y-2.5 tabular-nums">
          <div className="flex min-w-0 flex-wrap gap-x-5 gap-y-1.5">
            <p className="text-sm font-semibold text-success">
              {LABELS.paid} {counts.paidGroups}/{groupCount} · {thousands(counts.paidAmount)}
            </p>
            <p className="text-sm font-semibold text-danger">
              {LABELS.outstanding} {thousands(counts.outstandingAmount)}
            </p>
          </div>
          <Progress
            aria-label={LABELS.paid}
            value={counts.paidGroups}
            maxValue={groupCount || 1}
            size="sm"
            classNames={{ track: 'bg-subtle', indicator: 'bg-accent' }}
          />
          {shuttles.totalBalls > 0 && (
            <p className="text-xs text-muted">
              {LABELS.shuttleCount(shuttles.totalBalls)} ({thousands(shuttles.totalCost)})
            </p>
          )}
          {pricing && (
            <p className="text-xs font-medium text-muted">
              {[
                `${LABELS.memberFemale} ${formatMoneyThousand(pricing.inUse.memberFemale)}`,
                `${LABELS.memberMale} ${formatMoneyThousand(pricing.inUse.memberMale)}`,
                `${LABELS.guestMale} ${formatMoneyThousand(pricing.inUse.guestMale)}`,
                `${LABELS.guestFemale} ${formatMoneyThousand(pricing.inUse.guestFemale)}`,
              ].join(' · ')}
            </p>
          )}
        </div>
        <div className="min-w-0 space-y-1 text-center">
          {qr.error ? (
            <Alert tone="danger">{qr.error}</Alert>
          ) : qr.url ? (
            <Image
              src={qr.url}
              alt="VietQR Napas 247"
              width={176}
              height={176}
              unoptimized
              className="mx-auto h-auto w-full max-w-44 rounded-lg bg-white object-contain"
            />
          ) : (
            <>
              <SummaryQrBone />
              <p className="text-xs text-muted">Đang tải...</p>
            </>
          )}
          {qr.account && (
            <p className="text-xs font-medium text-ink tabular-nums [overflow-wrap:anywhere]">{qr.account}</p>
          )}
        </div>
      </div>
    </Panel>
  );
}
