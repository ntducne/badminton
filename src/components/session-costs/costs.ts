import type {
  ExpenseAdvance, ExpenseCategory, Session, SessionDrink, SessionExpense, SessionParticipant, ShuttlecockBatch,
} from '@/lib/types';

type Share = { participantId: string; participantName: string; quantity: number; amount?: number };

export type DrinkDraft = Omit<SessionDrink, 'assignedParticipants'> & { assignedParticipants?: Share[] };

export interface CostChange {
  drinks?: DrinkDraft[];
  expenses?: SessionExpense[];
  shuttleUsages?: Session['shuttleUsages'];
  advances?: ExpenseAdvance[];
}

export interface Stamp {
  newId: () => string;
  now: string;
}

export interface DrinkForm {
  id?: string;
  name: string;
  quantity: number;
  unitPrice: number;
  usedBy: string[] | null;
  payerId: string;
}

export interface ExpenseForm {
  id?: string;
  name: string;
  amount: number;
  usedBy: string[] | null;
  payerId: string;
}

export interface ShuttleForm {
  id?: string;
  batchId: string;
  brandName: string;
  ballsUsed: number;
}

export interface AdvanceForm {
  id?: string;
  payerId: string;
  category: ExpenseCategory;
  amount: number;
}

export const attendees = (participants: SessionParticipant[]) =>
  participants.filter((participant) => participant.attendanceStatus === 'ATTENDING');

export function initialSelection(attending: string[], assigned: string[] | undefined): string[] {
  return assigned?.length ? attending.filter((id) => assigned.includes(id)) : attending;
}

export const everyoneSelected = (attending: string[], selected: string[]) =>
  selected.length > 0 && attending.every((id) => selected.includes(id));

export const toggleEveryone = (attending: string[], checked: boolean) => (checked ? [...attending] : []);

export function togglePerson(selected: string[], id: string, checked: boolean): string[] {
  if (!checked) return selected.filter((item) => item !== id);
  return selected.includes(id) ? selected : [...selected, id];
}

export const usedByValue = (attending: string[], selected: string[]) =>
  (everyoneSelected(attending, selected) ? null : attending.filter((id) => selected.includes(id)));

export function ballsLeft(
  batch: Pick<ShuttlecockBatch, 'id' | 'remainingBalls'>,
  usages: Session['shuttleUsages'],
  editingId?: string
): number {
  const used = usages
    .filter((usage) => usage.batchId === batch.id && usage.id !== editingId)
    .reduce((sum, usage) => sum + usage.ballsUsed, 0);
  return Math.max(0, batch.remainingBalls - used);
}

export const drinkTotal = (quantity: number, unitPrice: number) => Math.round(quantity * unitPrice);

export const participantOfUser = (participants: SessionParticipant[], userId: string) =>
  participants.find((participant) => participant.userId === userId || participant.id === userId);

const upsert = <T extends { id: string }>(items: T[], next: T) => (
  items.some((item) => item.id === next.id)
    ? items.map((item) => (item.id === next.id ? next : item))
    : [...items, next]
);

function linkAdvance(
  session: Session,
  item: { id: string; name: string; amount: number; category: ExpenseCategory },
  payerId: string,
  stamp: Stamp
): ExpenseAdvance[] {
  const advances = session.advances || [];
  const others = advances.filter((advance) => advance.expenseId !== item.id);
  const payer = session.participants.find((participant) => participant.id === payerId);
  if (!payer) return others;
  const userId = payer.userId || payer.id;
  const current = advances.find((advance) => advance.expenseId === item.id && advance.userId === userId);
  const next: ExpenseAdvance = {
    ...(current ?? {
      id: stamp.newId(),
      sessionId: session.id,
      expenseId: item.id,
      refundStatus: 'UNREFUNDED' as const,
      refundedAmount: 0,
      createdAt: stamp.now,
    }),
    category: item.category,
    userId,
    userName: payer.userName,
    amount: item.amount,
    notes: item.name,
  };
  return current
    ? advances
      .filter((advance) => advance.expenseId !== item.id || advance.id === current.id)
      .map((advance) => (advance.id === current.id ? next : advance))
    : [...others, next];
}

export function saveDrink(session: Session, form: DrinkForm, stamp: Stamp): CostChange {
  const drinks: DrinkDraft[] = session.drinks || [];
  const existing = drinks.find((drink) => drink.id === form.id);
  const id = form.id ?? stamp.newId();
  const shares = (form.usedBy ?? []).flatMap((participantId) => {
    const participant = session.participants.find((item) => item.id === participantId);
    if (!participant) return [];
    const quantity = existing?.assignedParticipants?.find((share) => share.participantId === participantId)?.quantity;
    return [{ participantId, participantName: participant.userName, quantity: quantity ?? 1 }];
  });
  const next: DrinkDraft = {
    ...existing,
    id,
    sessionId: session.id,
    drinkName: form.name,
    isShared: shares.length !== 1,
    quantity: form.quantity,
    unitPrice: form.unitPrice,
    totalCost: 0,
    assignedParticipants: shares,
  };
  return {
    drinks: upsert(drinks, next),
    advances: linkAdvance(
      session,
      { id, name: form.name, amount: drinkTotal(form.quantity, form.unitPrice), category: 'DRINK' },
      form.payerId,
      stamp
    ),
  };
}

export function saveExpense(session: Session, form: ExpenseForm, stamp: Stamp): CostChange {
  const expenses = session.expenses || [];
  const id = form.id ?? stamp.newId();
  const next: SessionExpense = {
    ...expenses.find((expense) => expense.id === id),
    id,
    sessionId: session.id,
    category: 'OTHER',
    title: form.name,
    amount: form.amount,
    splitParticipantIds: (form.usedBy ?? []).filter(
      (participantId) => session.participants.some((item) => item.id === participantId)
    ),
  };
  return {
    expenses: upsert(expenses, next),
    advances: linkAdvance(
      session, { id, name: form.name, amount: form.amount, category: 'OTHER' }, form.payerId, stamp
    ),
  };
}

export function saveShuttle(session: Session, form: ShuttleForm, stamp: Stamp): CostChange {
  const usages = session.shuttleUsages || [];
  const id = form.id ?? stamp.newId();
  return {
    shuttleUsages: upsert(usages, {
      ...usages.find((usage) => usage.id === id),
      id,
      sessionId: session.id,
      batchId: form.batchId,
      brandName: form.brandName,
      ballsUsed: form.ballsUsed,
      pricePerBall: 0,
      totalCost: 0,
    }),
  };
}

export function saveAdvance(session: Session, form: AdvanceForm, stamp: Stamp): CostChange {
  const advances = session.advances || [];
  const existing = advances.find((advance) => advance.id === form.id);
  const payer = session.participants.find((participant) => participant.id === form.payerId);
  if (!payer) return { advances };
  return {
    advances: upsert(advances, {
      ...(existing ?? {
        id: stamp.newId(),
        sessionId: session.id,
        refundStatus: 'UNREFUNDED' as const,
        refundedAmount: 0,
        createdAt: stamp.now,
      }),
      category: form.category,
      userId: payer.userId || payer.id,
      userName: payer.userName,
      amount: form.amount,
    }),
  };
}

const unlinked = (session: Session, itemId: string) =>
  (session.advances || []).filter((advance) => advance.expenseId !== itemId);

export const removeDrink = (session: Session, id: string): CostChange => ({
  drinks: (session.drinks || []).filter((drink) => drink.id !== id),
  advances: unlinked(session, id),
});

export const removeExpense = (session: Session, id: string): CostChange => ({
  expenses: (session.expenses || []).filter((expense) => expense.id !== id),
  advances: unlinked(session, id),
});

export const removeShuttle = (session: Session, id: string): CostChange => ({
  shuttleUsages: (session.shuttleUsages || []).filter((usage) => usage.id !== id),
});

export const removeAdvance = (session: Session, id: string): CostChange => ({
  advances: (session.advances || []).filter((advance) => advance.id !== id),
});
