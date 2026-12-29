import React from 'react';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { SessionsView } from '@/components/SessionsView';

export const dynamic = 'force-dynamic';

export default async function SessionsListPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  return <SessionsView user={user} />;
}
