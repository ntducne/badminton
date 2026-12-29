import type { Db } from 'mongodb';
import type { Actor } from './policy';
import { withPrepaidDefaults } from './prepaid';
import { buildSessionSummary } from './session-summary';
import type { Payment, Session } from './types';

export async function loadSessionSummary(db: Db, sessionId: string, actor: Actor) {
  const session = await db.collection<Session>('sessions').findOne({ id: sessionId });
  if (!session) return null;
  const payments = await db.collection<Payment>('payments').find({ sessionId }).toArray();
  const collections = await db.collection<Payment>('payments')
    .find({ sourcePaymentId: { $in: payments.map((payment) => payment.id) } }).toArray();
  return buildSessionSummary(
    await withPrepaidDefaults(db, session),
    [...payments, ...collections.filter((item) => !payments.some((payment) => payment.id === item.id))],
    actor
  );
}
