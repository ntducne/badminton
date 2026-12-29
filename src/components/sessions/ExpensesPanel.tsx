import React from 'react';
import { Calendar } from 'lucide-react';
import type { Confirm } from '@/components/confirm';
import { CostPanels } from '@/components/session-costs/CostPanels';
import { iconSize } from '@/components/styles';
import { DataRow, Panel } from '@/components/ui';
import { formatMoney } from '@/lib/calculations';
import type { Session, SessionCalculation } from '@/lib/types';
import { expensesGridClass } from './layout';

export function ExpensesPanel({ session, calculation, canEdit, confirm, onChanged }: {
  session: Session;
  calculation: SessionCalculation | null;
  canEdit: boolean;
  confirm: Confirm;
  onChanged: () => Promise<void>;
}) {
  return (
    <div className={expensesGridClass}>
      <CostPanels session={session} calculation={calculation} canEdit={canEdit} confirm={confirm} onChanged={onChanged} />
      <Panel
        flush
        title={
          <span className="inline-flex items-center gap-2">
            <Calendar size={iconSize} className="shrink-0 text-muted" />
            <span>Tiền Sân</span>
          </span>
        }
        actions={<span className="text-sm font-semibold tabular-nums">{formatMoney(session.totalCourtFee)}</span>}
      >
        {!session.courts?.length ? (
          <p className="px-3.5 py-3 text-sm text-muted">Chưa có thông tin sân nào được thêm.</p>
        ) : (
          <div className="divide-y divide-line">
            {session.courts.map((court) => (
              <DataRow
                key={court.id}
                title={court.courtName}
                subtitle={<span className="tabular-nums">{`${court.hours} tiếng • ${formatMoney(court.hourlyRate)} / giờ`}</span>}
                trailing={<span className="text-sm font-semibold">{formatMoney(court.totalCost)}</span>}
              />
            ))}
          </div>
        )}
        {!calculation?.pricingInUse && (
          <p className="border-t border-line px-3.5 py-2.5 text-xs text-muted tabular-nums">
            Chia đều cho {calculation?.activeCount} người thực tế chơi (~{formatMoney(calculation?.courtFeePerPerson)} / người).
          </p>
        )}
      </Panel>
    </div>
  );
}
