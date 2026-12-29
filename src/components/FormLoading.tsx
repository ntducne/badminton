import React from 'react';
import { Navbar } from '@/components/Navbar';
import { FormSkeleton } from '@/components/skeletons';
import { mainClass } from './styles';

export default function FormLoading() {
  return (
    <div className="min-h-dvh">
      <Navbar user={null} />
      <main className={mainClass}>
        <FormSkeleton />
      </main>
    </div>
  );
}
