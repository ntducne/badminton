import { describe, expect, test } from 'bun:test';
import {
  ballsLeft, everyoneSelected, initialSelection, removeDrink, removeExpense, saveAdvance, saveDrink, saveExpense,
  saveShuttle, toggleEveryone, togglePerson, usedByValue,
} from '../src/components/session-costs/costs';
import type { Session, SessionParticipant } from '../src/lib/types';

const person = (id: string, userId?: string) => ({
  id, userId, userName: `name-${id}`, attendanceStatus: 'ATTENDING',
}) as SessionParticipant;

const stamp = () => {
  let next = 0;
  return { newId: () => `new-${++next}`, now: '2026-12-28T10:00:00.000Z' };
};

const session = (extra: Partial<Session> = {}) => ({
  id: 's1',
  participants: [person('p1', 'u1'), person('p2', 'u2'), person('g1')],
  drinks: [],
  expenses: [],
  shuttleUsages: [],
  advances: [],
  ...extra,
}) as unknown as Session;

const drinkForm = { name: 'Trà đá', quantity: 2, unitPrice: 15000, usedBy: null, payerId: '' };

describe('who used it', () => {
  const ids = ['p1', 'p2'];

  test('everyone is ticked when nobody is assigned', () => {
    expect(initialSelection(ids, [])).toEqual(ids);
    expect(initialSelection(ids, ['p2', 'gone'])).toEqual(['p2']);
  });

  test('the all box follows the people', () => {
    const one = togglePerson(ids, 'p1', false);
    expect(everyoneSelected(ids, one)).toBe(false);
    expect(usedByValue(ids, one)).toEqual(['p2']);
    expect(usedByValue(ids, togglePerson(one, 'p1', true))).toBeNull();
    expect(toggleEveryone(ids, false)).toEqual([]);
    expect(everyoneSelected(ids, [])).toBe(false);
  });
});

describe('drinks', () => {
  test('everyone sends an empty list and no advance', () => {
    const change = saveDrink(session(), drinkForm, stamp());
    expect(change.drinks).toEqual([{
      id: 'new-1', sessionId: 's1', drinkName: 'Trà đá', isShared: true,
      quantity: 2, unitPrice: 15000, totalCost: 0, assignedParticipants: [],
    }]);
    expect(change.advances).toEqual([]);
  });

  test('one person is not shared and a payer gets a linked advance', () => {
    const change = saveDrink(session(), { ...drinkForm, usedBy: ['p2'], payerId: 'g1' }, stamp());
    expect(change.drinks?.[0].isShared).toBe(false);
    expect(change.drinks?.[0].assignedParticipants).toEqual([
      { participantId: 'p2', participantName: 'name-p2', quantity: 1 },
    ]);
    expect(change.advances).toEqual([{
      id: 'new-2', sessionId: 's1', expenseId: 'new-1', category: 'DRINK', userId: 'g1', userName: 'name-g1',
      amount: 30000, refundStatus: 'UNREFUNDED', refundedAmount: 0, notes: 'Trà đá',
      createdAt: '2026-12-28T10:00:00.000Z',
    }]);
  });

  test('editing keeps other fields and quantities and moves the advance amount', () => {
    const first = saveDrink(session(), { ...drinkForm, usedBy: ['p1', 'p2'], payerId: 'p1' }, stamp());
    const stored = session({
      drinks: [{
        ...first.drinks![0],
        drinkItemId: 'item',
        assignedParticipants: [{ participantId: 'p1', participantName: 'name-p1', quantity: 3, amount: 1 }],
      }] as Session['drinks'],
      advances: first.advances,
    });
    const change = saveDrink(stored, {
      ...drinkForm, id: 'new-1', unitPrice: 20000, usedBy: ['p1', 'p2'], payerId: 'p1',
    }, stamp());
    expect(change.drinks?.[0].drinkItemId).toBe('item');
    expect(change.drinks?.[0].assignedParticipants).toEqual([
      { participantId: 'p1', participantName: 'name-p1', quantity: 3 },
      { participantId: 'p2', participantName: 'name-p2', quantity: 1 },
    ]);
    expect(change.advances).toEqual([{ ...first.advances![0], amount: 40000 }]);
  });

  test('clearing the payer or deleting the drink removes only its advance', () => {
    const first = saveDrink(session(), { ...drinkForm, payerId: 'p1' }, stamp());
    const court = { ...first.advances![0], id: 'court', expenseId: undefined };
    const stored = session({ drinks: first.drinks as Session['drinks'], advances: [court, ...first.advances!] });
    expect(saveDrink(stored, { ...drinkForm, id: 'new-1' }, stamp()).advances).toEqual([court]);
    expect(removeDrink(stored, 'new-1')).toEqual({ drinks: [], advances: [court] });
  });
});

describe('other costs, shuttles and advances', () => {
  test('an other cost carries its split and payer', () => {
    const change = saveExpense(
      session(), { name: 'Quấn cán', amount: 20000, usedBy: ['p1'], payerId: 'p2' }, stamp()
    );
    expect(change.expenses).toEqual([{
      id: 'new-1', sessionId: 's1', category: 'OTHER', title: 'Quấn cán', amount: 20000, splitParticipantIds: ['p1'],
    }]);
    expect(change.advances?.[0]).toMatchObject({ expenseId: 'new-1', category: 'OTHER', userId: 'u2', amount: 20000 });
    const stored = session({ expenses: change.expenses, advances: change.advances });
    expect(removeExpense(stored, 'new-1')).toEqual({ expenses: [], advances: [] });
  });

  test('balls left counts this session other usages', () => {
    const usages = saveShuttle(session(), { batchId: 'b1', brandName: 'B', ballsUsed: 4 }, stamp()).shuttleUsages!;
    const batch = { id: 'b1', remainingBalls: 10 };
    expect(ballsLeft(batch, usages)).toBe(6);
    expect(ballsLeft(batch, usages, 'new-1')).toBe(10);
  });

  test('an advance on its own has no expense link', () => {
    const change = saveAdvance(session(), { payerId: 'p1', category: 'COURT', amount: 200000 }, stamp());
    expect(change.advances).toEqual([{
      id: 'new-1', sessionId: 's1', category: 'COURT', userId: 'u1', userName: 'name-p1', amount: 200000,
      refundStatus: 'UNREFUNDED', refundedAmount: 0, createdAt: '2026-12-28T10:00:00.000Z',
    }]);
  });
});
