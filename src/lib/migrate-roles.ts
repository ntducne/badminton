import { getMongoClient } from './db.ts';

const apply = process.argv.includes('--apply');

async function migrateRoles() {
  const client = await getMongoClient();
  const db = client.db(process.env.MONGO_DB_DATABASE || 'badminton_db');
  const users = db.collection('users');
  const targets = await users.find({ role: 'MEMBER' }, { projection: { _id: 0, id: 1 } }).toArray();
  const report = { database: db.databaseName, dryRun: !apply, matched: targets.length };

  if (apply && targets.length > 0) {
    const mongoSession = client.startSession();
    try {
      await mongoSession.withTransaction(async () => {
        const now = new Date().toISOString();
        for (const target of targets) {
          const result = await users.updateOne(
            { id: target.id, role: 'MEMBER' },
            { $set: { role: 'USER', updatedAt: now } },
            { session: mongoSession }
          );
          if (result.modifiedCount !== 1) continue;
          await db.collection('audit_logs').insertOne({
            id: `audit:migration:role:${target.id}`,
            entityType: 'USER',
            entityId: target.id,
            action: 'UPDATE',
            oldData: { role: 'MEMBER' },
            newData: { role: 'USER' },
            userId: 'migration:roles',
            userName: 'migration:roles',
            requestId: 'migration:roles',
            createdAt: now,
          }, { session: mongoSession });
        }
      });
    } finally {
      await mongoSession.endSession();
    }
  }

  console.log(JSON.stringify(report, null, 2));
  await client.close();
}

migrateRoles().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
