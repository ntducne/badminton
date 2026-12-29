import bcrypt from 'bcryptjs';
import { writeAudit } from './audit';
import { getDb } from './db';
import { publicUser } from './policy';
import { withTransaction } from './service';
import type { User } from './types';

export async function createEnvAdmin(phone: string, submittedPassword: string): Promise<void> {
  const configured = process.env.ADMIN_PASSWORD;
  if (!configured || submittedPassword !== configured) return;
  if (await (await getDb()).collection<User>('users').findOne({ phone })) return;
  const password = await bcrypt.hash(configured, 10);
  await withTransaction(async (db, mongoSession) => {
    const users = db.collection<User>('users');
    if (await users.findOne({ phone }, { session: mongoSession })) return;
    const now = new Date().toISOString();
    const name = process.env.ADMIN_NAME?.trim() || phone;
    const user: User = {
      id: `u-${crypto.randomUUID()}`,
      name,
      phone,
      password,
      role: 'ADMIN',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    await users.insertOne({ ...user }, { session: mongoSession });
    await writeAudit(db, mongoSession, user, crypto.randomUUID(), {
      entityType: 'USER', entityId: user.id, action: 'CREATE', newData: publicUser(user),
    });
  }, ['users']);
}
