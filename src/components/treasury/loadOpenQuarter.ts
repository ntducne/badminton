import { requestJson } from '@/components/quarters/api';
import { isQuarterFrozen } from '@/lib/session-state';
import type { Quarter } from '@/lib/types';

export async function loadOpenQuarter(quarterId: string): Promise<Quarter> {
  const { quarters } = await requestJson<{ quarters: Quarter[] }>('/api/quarters');
  const quarter = quarters.find((item) => item.id === quarterId);
  if (!quarter) throw new Error('Không tìm thấy quý');
  if (isQuarterFrozen(quarter)) throw new Error('Không thể đổi cấu hình sau khi quyết toán quý');
  return quarter;
}
