import { formatMoneyThousand } from '@/lib/calculations';
import { LABELS } from '@/lib/labels';
import type { buildSessionSummary } from '@/lib/session-summary';

export type Summary = ReturnType<typeof buildSessionSummary>;
export type SummaryGroup = Summary['groups'][number];
type Member = SummaryGroup['members'][number];

export const thousands = (amount: number) => `${formatMoneyThousand(amount)}k`;

export function working(member: Member, paid: boolean) {
  if (!member.price && !member.extras) return '';
  const guestLabel = member.gender === 'MALE'
    ? LABELS.guestMale
    : member.gender === 'FEMALE' ? LABELS.guestFemale : '';
  const base = member.isGuest && guestLabel
    ? guestLabel
    : `${formatMoneyThousand(member.price)}${member.deduction ? ` - ${formatMoneyThousand(member.deduction)}` : ''}`;
  const extras = member.extras ? ` + ${formatMoneyThousand(member.extras)}` : '';
  const advanced = !paid && member.advancedAmount ? ` - ${formatMoneyThousand(member.advancedAmount)}` : '';
  return `${base}${extras}${advanced}`;
}
