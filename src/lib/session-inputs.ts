import { ceilToThousand } from './calculations';
import { removeParticipant } from './payers';
import type {
  ExpenseAdvance, PaymentMethod, Session, SessionCollection, SessionDrink, SessionParticipant, ShuttlecockBatch,
} from './types';

type AssignedDrink = { participantId: string; participantName: string; quantity: number; amount?: number };

export type SessionCostUpdate = Omit<Partial<Session>, 'drinks'> & {
  drinks?: Array<Omit<SessionDrink, 'assignedParticipants'> & { assignedParticipants?: AssignedDrink[] }>;
};

export type SessionReferenceError = 'PARTICIPANT_NOT_FOUND' | 'BATCH_NOT_FOUND' | 'PAYER_NOT_PARTICIPANT';

const payerIndex = (participants: SessionParticipant[], userId: string) =>
  participants.findIndex((participant) => participant.userId === userId || participant.id === userId);

export function applyAdvances(participants: SessionParticipant[], advances: ExpenseAdvance[]): SessionParticipant[] {
  const totals = new Map<number, number>();
  for (const advance of advances) {
    const index = payerIndex(participants, advance.userId);
    if (index >= 0) totals.set(index, (totals.get(index) || 0) + advance.amount);
  }
  return participants.map((participant, index) => ({ ...participant, totalAdvanced: totals.get(index) || 0 }));
}

export function findReferenceError(
  participants: SessionParticipant[],
  batches: Pick<ShuttlecockBatch, 'id' | 'cancelledAt'>[],
  update: Pick<SessionCostUpdate, 'shuttleUsages' | 'drinks' | 'expenses' | 'advances'>
): SessionReferenceError | null {
  const ids = new Set(participants.map((participant) => participant.id));
  const referenced = [
    ...(update.drinks || []).flatMap((drink) => (drink.assignedParticipants || []).map((share) => share.participantId)),
    ...(update.expenses || []).flatMap((expense) => expense.splitParticipantIds),
  ];
  if (referenced.some((id) => !ids.has(id))) return 'PARTICIPANT_NOT_FOUND';
  const usable = new Set(batches.filter((batch) => !batch.cancelledAt).map((batch) => batch.id));
  if ((update.shuttleUsages || []).some((usage) => usage.batchId !== 'FIFO' && !usable.has(usage.batchId))) {
    return 'BATCH_NOT_FOUND';
  }
  if ((update.advances || []).some((advance) => payerIndex(participants, advance.userId) < 0)) {
    return 'PAYER_NOT_PARTICIPANT';
  }
  return null;
}

export type CollectionInput = {
  id?: string;
  fromParticipantId: string;
  collectedByUserId: string;
  amount: number;
  method: PaymentMethod;
};

export function mergeCollections(
  participants: SessionParticipant[],
  existing: SessionCollection[],
  requested: CollectionInput[],
  collectors: Map<string, string>
): { collections: SessionCollection[]; error: 'INVALID_COLLECTOR' | 'PARTICIPANT_NOT_FOUND' | 'COLLECTION_APPLIED' | null } {
  const applied = existing.filter((item) => item.appliedPaymentId);
  const fail = (error: 'INVALID_COLLECTOR' | 'PARTICIPANT_NOT_FOUND' | 'COLLECTION_APPLIED') =>
    ({ collections: existing, error });
  const collections: SessionCollection[] = [...applied];
  for (const item of requested) {
    if (applied.some((done) => done.id === item.id)) return fail('COLLECTION_APPLIED');
    const from = participants.find((participant) => participant.id === item.fromParticipantId);
    if (!from) return fail('PARTICIPANT_NOT_FOUND');
    const collectedByName = collectors.get(item.collectedByUserId);
    if (!collectedByName || from.userId === item.collectedByUserId) return fail('INVALID_COLLECTOR');
    collections.push({ ...item, id: item.id || `col-${crypto.randomUUID()}`, collectedByName });
  }
  return { collections, error: null };
}

export function excessCollections(
  participants: Pick<SessionParticipant, 'id' | 'netSettlement' | 'userName'>[],
  collections: SessionCollection[]
) {
  return participants.filter((participant) => {
    const collected = collections
      .filter((item) => !item.appliedPaymentId && item.fromParticipantId === participant.id)
      .reduce((sum, item) => sum + item.amount, 0);
    return collected > 0 && collected > Math.max(0, participant.netSettlement);
  }).map((participant) => ({ participantId: participant.id, userName: participant.userName }));
}

export function splitDrink(
  assigned: AssignedDrink[] | undefined, totalCost: number
): { assignedParticipants: NonNullable<SessionDrink['assignedParticipants']> } {
  if (!assigned?.length) return { assignedParticipants: [] };
  const quantity = assigned.reduce((sum, share) => sum + share.quantity, 0);
  return {
    assignedParticipants: assigned.map((share) => ({
      ...share, amount: ceilToThousand((totalCost * share.quantity) / quantity),
    })),
  };
}

export function removePerson(session: Session, participantId: string): Session {
  return {
    ...session,
    participants: removeParticipant(session.participants, participantId),
    drinks: session.drinks.map((drink) => (
      drink.assignedParticipants?.some((share) => share.participantId === participantId)
        ? {
          ...drink,
          ...splitDrink(
            drink.assignedParticipants.filter((share) => share.participantId !== participantId), drink.totalCost
          ),
        }
        : drink
    )),
    expenses: session.expenses.map((expense) => (
      expense.splitParticipantIds?.includes(participantId)
        ? { ...expense, splitParticipantIds: expense.splitParticipantIds.filter((id) => id !== participantId) }
        : expense
    )),
  };
}

export function computeSessionTotals(
  sessionId: string,
  batches: ShuttlecockBatch[],
  update: SessionCostUpdate
): Partial<Session> {
  const { drinks, ...rest } = update;
  const next: Partial<Session> = { ...rest };
  if (update.courts) {
    next.courts = update.courts.map((court) => ({
      ...court, sessionId, totalCost: Math.round(court.hours * court.hourlyRate),
    }));
  }
  if (update.shuttleUsages) {
    const fifo = batches
      .filter((batch) => !batch.cancelledAt && batch.remainingBalls > 0)
      .sort((a, b) => a.purchaseDate.localeCompare(b.purchaseDate));
    next.shuttleUsages = update.shuttleUsages.map((usage) => {
      const batch = usage.batchId === 'FIFO' ? fifo[0] : batches.find((item) => item.id === usage.batchId);
      const pricePerBall = batch?.pricePerBall || 0;
      return { ...usage, sessionId, pricePerBall, totalCost: usage.ballsUsed * pricePerBall };
    });
  }
  if (drinks) {
    next.drinks = drinks.map((drink) => {
      const totalCost = Math.round(drink.quantity * drink.unitPrice);
      return { ...drink, sessionId, totalCost, ...splitDrink(drink.assignedParticipants, totalCost) };
    });
  }
  if (update.expenses) next.expenses = update.expenses.map((expense) => ({ ...expense, sessionId }));
  if (update.advances) next.advances = update.advances.map((advance) => ({ ...advance, sessionId }));
  return next;
}
