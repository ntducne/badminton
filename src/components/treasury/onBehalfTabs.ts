import type { MorphTabItem } from '@/components/motion';
import { LABELS } from '@/lib/labels';
import type { OnBehalfFilter } from './money-format';

export const onBehalfTabs: MorphTabItem<OnBehalfFilter>[] = [
  { id: 'ALL', label: LABELS.all },
  { id: 'PAID_FOR_OTHERS', label: LABELS.paidForOthers },
  { id: 'COLLECTED_FOR_FUND', label: LABELS.collectedForFund },
];
