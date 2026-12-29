import { isQuarterFrozen } from '@/lib/session-state';
import type { Quarter, SchedulePlan, Session } from '@/lib/types';
import { requestJson } from './api';
import type { QuarterConfig } from './quarter-format';

export type QuarterDetail = {
  quarter: Quarter;
  config: QuarterConfig;
  daysOff: string[];
  schedules: SchedulePlan[];
  members: Array<{ id: string; isActive: boolean }>;
  sessionsSummary: { total: number; byStatus: Partial<Record<Session['status'], number>> };
  courtCost: { planned: number; rentRecorded: number };
};

export async function loadOpenQuarter(id: string): Promise<QuarterDetail> {
  const detail = await requestJson<QuarterDetail>(`/api/quarters/${id}`);
  if (isQuarterFrozen(detail.quarter)) throw new Error('Không thể đổi cấu hình sau khi quyết toán quý');
  return detail;
}
