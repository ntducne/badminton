import type { AuthSessionUser } from './auth';
import { writeAudit } from './audit';
import { getDb } from './db';
import { ServiceError, withTransaction } from './service';
import type { DrinkItem } from './types';

const notFound = () => new ServiceError('Dữ liệu không hợp lệ', 404, 'DRINK_NOT_FOUND');

export async function listDrinks(includeInactive: boolean) {
  return (await getDb()).collection<DrinkItem>('drink_items')
    .find(includeInactive ? {} : { isActive: true }, { projection: { _id: 0 } }).toArray();
}

export async function getDrink(id: string) {
  const drink = await (await getDb()).collection<DrinkItem>('drink_items')
    .findOne({ id }, { projection: { _id: 0 } });
  if (!drink) throw notFound();
  return drink;
}

export async function createDrink(
  input: Pick<DrinkItem, 'name' | 'unitPrice' | 'isSharedPitcher'>, actor: AuthSessionUser, requestId: string
) {
  return withTransaction(async (db, mongoSession) => {
    const drink: DrinkItem = { id: `drink-${crypto.randomUUID()}`, ...input, isActive: true };
    await db.collection<DrinkItem>('drink_items').insertOne({ ...drink }, { session: mongoSession });
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'DRINK_ITEM', entityId: drink.id, action: 'CREATE', newData: drink,
    });
    return drink;
  });
}

export async function updateDrink(
  id: string, changes: Partial<Omit<DrinkItem, 'id'>>, actor: AuthSessionUser, requestId: string
) {
  return withTransaction(async (db, mongoSession) => {
    const drinks = db.collection<DrinkItem>('drink_items');
    const current = await drinks.findOne({ id }, { session: mongoSession, projection: { _id: 0 } });
    if (!current) throw notFound();
    const next = { ...current, ...changes };
    await drinks.replaceOne({ id }, next, { session: mongoSession });
    await writeAudit(db, mongoSession, actor, requestId, {
      entityType: 'DRINK_ITEM', entityId: id, action: 'UPDATE', oldData: current, newData: next,
    });
    return next;
  });
}
