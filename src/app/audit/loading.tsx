import React from 'react';
import { Navbar } from '@/components/Navbar';
import { AuditSkeleton } from '@/components/skeletons';
import { mainClass } from '@/components/styles';

export default function Loading() {
  return (
    <div className="min-h-dvh">
      <Navbar user={null} />
      <main className={mainClass}>
        <AuditSkeleton />
      </main>
    </div>
  );
}
