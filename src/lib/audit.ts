import type { ClientSession, Db } from 'mongodb';
import type { AuditLog } from './types';

export type AuditInput = {
  entityType: string;
  entityId: string;
  action: string;
  oldData?: unknown;
  newData?: unknown;
  reason?: string;
};

export async function writeAudit(
  db: Db,
  mongoSession: ClientSession,
  actor: { id: string; name: string },
  requestId: string,
  input: AuditInput
): Promise<void> {
  await db.collection<AuditLog>('audit_logs').insertOne({
    ...input,
    id: `audit:${input.entityType.toLowerCase()}:${crypto.randomUUID()}`,
    userId: actor.id,
    userName: actor.name,
    requestId,
    createdAt: new Date().toISOString(),
  }, { session: mongoSession });
}

export function buildPasswordAudit(user: { id: string; phone: string }, now: string): AuditLog {
  return {
    id: `audit:pwd:${crypto.randomUUID()}`,
    entityType: 'USER',
    entityId: user.id,
    action: 'UPDATE',
    oldData: null,
    newData: { phone: user.phone, action: 'CHANGE_PASSWORD' },
    userId: 'system',
    userName: 'CLI Script',
    requestId: crypto.randomUUID(),
    createdAt: now,
  };
}
