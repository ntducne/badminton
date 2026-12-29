import React from 'react';
import { LoginSkeleton } from '@/components/skeletons';
import { Bone } from '@/components/skeletons/base';
import { iconButtonClass } from '@/components/styles';

export default function Loading() {
  return (
    <main className="relative grid min-h-dvh place-items-center bg-canvas px-3 py-18 sm:px-6">
      <div aria-hidden="true" className="absolute top-4 right-4">
        <Bone className={iconButtonClass} />
      </div>
      <LoginSkeleton />
    </main>
  );
}
