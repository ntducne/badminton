import { paymentOutstanding } from './payment-math';
import { isManager, type Actor } from './policy';
import type { Payment, Session, SessionParticipant } from './types';

type PersonTotal = {
  personId: string;
  name: string;
  collected: number;
  notHandedOver: number;
  advanced: number;
  advancedNotRefunded: number;
  paidForOthers: number;
};

export function onBehalfSection(
  session: Session,
  participants: SessionParticipant[],
  payments: Payment[],
  actor: Actor
) {
  const byId = new Map(participants.map((item) => [item.id, item]));
  const byUser = (userId: string) => participants.find((item) => item.userId === userId || item.id === userId);
  const paymentById = new Map(payments.map((item) => [item.id, item]));

  const pending = (session.isSettled ? [] : session.collections || [])
    .filter((item) => !item.appliedPaymentId)
    .map((item) => ({
      collectionId: item.id as string | null,
      collectionPaymentId: null as string | null,
      version: null as number | null,
      collectorUserId: item.collectedByUserId,
      collectorName: item.collectedByName,
      fromParticipantId: item.fromParticipantId as string | null,
      fromName: byId.get(item.fromParticipantId)?.userName ?? '',
      amount: item.amount,
      handedOver: false,
    }));
  const recorded = payments
    .filter((item) => item.sourcePaymentId && item.status !== 'CANCELLED')
    .map((item) => {
      const source = paymentById.get(item.sourcePaymentId!);
      return {
        collectionId: null as string | null,
        collectionPaymentId: item.id as string | null,
        version: (item.version || 0) as number | null,
        collectorUserId: item.payerId!,
        collectorName: item.payerName,
        fromParticipantId: source?.participantId ?? null,
        fromName: source?.payerName ?? '',
        amount: item.expectedAmount,
        handedOver: paymentOutstanding(item) === 0,
      };
    });

  const collected = [...pending, ...recorded];
  const costs = (session.advances || []).map((advance) => {
    const payer = byUser(advance.userId);
    return {
      advanceId: advance.id,
      userId: advance.userId,
      userName: advance.userName,
      category: advance.category
        ?? session.expenses.find((expense) => expense.id === advance.expenseId)?.category
        ?? null,
      amount: advance.amount,
      notes: advance.notes || '',
      refunded: session.isSettled
        ? (payer?.netSettlement ?? -1) >= 0
        : advance.refundStatus === 'REFUNDED',
    };
  });
  const paidFor = participants.flatMap((item) => {
    const payer = item.paidByParticipantId ? byId.get(item.paidByParticipantId) : undefined;
    if (!payer) return [];
    return [{
      payerParticipantId: payer.id,
      payerUserId: payer.userId ?? null,
      payerName: payer.userName,
      participantId: item.id,
      userId: item.userId ?? null,
      userName: item.userName,
      amount: item.totalCost,
      status: (item.netSettlement || 0) <= 0 ? 'PAID' : (item.totalPaid || 0) > 0 ? 'PARTIAL' : 'UNPAID',
    }];
  });

  const own = (userId: string | null | undefined) => isManager(actor) || userId === actor.id;
  const visibleCollected = collected.filter(
    (row) => own(row.collectorUserId) || own(byId.get(row.fromParticipantId || '')?.userId)
  );
  const visibleCosts = costs.filter((row) => own(row.userId));
  const visiblePaidFor = paidFor.filter((row) => own(row.payerUserId) || own(row.userId));

  const totals = new Map<string, PersonTotal>();
  const total = (personId: string, name: string) => {
    const existing = totals.get(personId) || {
      personId, name, collected: 0, notHandedOver: 0, advanced: 0, advancedNotRefunded: 0, paidForOthers: 0,
    };
    totals.set(personId, existing);
    return existing;
  };
  for (const row of visibleCollected) {
    const person = total(row.collectorUserId, row.collectorName);
    person.collected += row.amount;
    if (!row.handedOver) person.notHandedOver += row.amount;
  }
  for (const row of visibleCosts) {
    const person = total(row.userId, row.userName);
    person.advanced += row.amount;
    if (!row.refunded) person.advancedNotRefunded += row.amount;
  }
  for (const row of visiblePaidFor) {
    total(row.payerUserId || row.payerParticipantId, row.payerName).paidForOthers += row.amount;
  }

  return {
    collected: visibleCollected,
    costs: visibleCosts,
    paidFor: visiblePaidFor,
    totals: [...totals.values()],
  };
}
