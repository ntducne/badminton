import React from 'react';
import { mainClass } from '@/components/styles';
import { Navbar } from '@/components/Navbar';
import { CreateSessionSkeleton } from '@/components/skeletons';

export default function Loading() {
  return (
    <div className="min-h-dvh">
      <Navbar user={null} />
      <main className={mainClass}>
        <CreateSessionSkeleton />
      </main>
    </div>
  );
}
