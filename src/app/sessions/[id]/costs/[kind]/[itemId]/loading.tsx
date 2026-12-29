import React from 'react';
import { Navbar } from '@/components/Navbar';
import { SessionCostSkeleton } from '@/components/skeletons/sessions';
import { mainClass } from '@/components/styles';

export default function Loading() {
  return (
    <div className="min-h-dvh">
      <Navbar user={null} />
      <main className={mainClass}>
        <SessionCostSkeleton />
      </main>
    </div>
  );
}
