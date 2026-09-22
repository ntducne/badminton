import React from 'react';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { Session } from '@/lib/types';
import { SessionsView } from '@/components/SessionsView';
import { sanitizeSessionForUser } from '@/lib/data-access';

export const dynamic = 'force-dynamic';

export default async function SessionsListPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const db = await getDb();

  const rawSessions = await db
    .collection<Session>('sessions')
    .find({})
    .sort({ sessionDate: -1, startTime: -1 })
    .toArray();

  const sessions: Session[] = rawSessions.map((session) => {
    const sanitized = sanitizeSessionForUser(session, user);
    const rest = { ...(sanitized as unknown as Record<string, unknown>) };
    delete rest._id;
    return rest as unknown as Session;
  });

  return <SessionsView initialSessions={sessions} user={user} />;
}
