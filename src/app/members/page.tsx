import React from 'react';
import { redirect } from 'next/navigation';
import { QuarterMembersPanel } from '@/components/members/QuarterMembersPanel';
import { Navbar } from '@/components/Navbar';
import { mainClass } from '@/components/styles';
import { UsersPanel } from '@/components/users/UsersPanel';
import { getCurrentUser } from '@/lib/auth';
import { isManager } from '@/lib/policy';

export const dynamic = 'force-dynamic';

export default async function MembersPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  return (
    <div className="min-h-dvh">
      <Navbar user={user} />
      <main className={mainClass}>
        {isManager(user) ? <UsersPanel user={user} /> : <QuarterMembersPanel user={user} />}
      </main>
    </div>
  );
}
