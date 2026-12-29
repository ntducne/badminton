import React from 'react';
import { controlSizeClass, mainClass } from '@/components/styles';
import { Navbar } from '@/components/Navbar';
import { Bone, SessionSummarySkeleton } from '@/components/skeletons';

export default function Loading() {
  return (
    <div className="min-h-dvh">
      <Navbar user={null} />
      <main className={mainClass}>
        <Bone className={`${controlSizeClass} w-36 rounded-lg`} />
        <SessionSummarySkeleton />
      </main>
    </div>
  );
}
