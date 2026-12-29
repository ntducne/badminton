'use client';

import React from 'react';
import { controlSizeClass, mainClass } from '@/components/styles';
import { Panel } from '@/components/ui';
import { Bone, PageHeaderSkeleton } from './base';

function AccountFieldSkeleton({ width = 'w-36' }: { width?: string }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Bone className={`h-3.5 ${width} max-w-full rounded-lg`} />
      <Bone className={`${controlSizeClass} w-full rounded-lg`} />
    </div>
  );
}

export function ChangePasswordSkeleton() {
  return (
    <div className={mainClass} aria-hidden="true">
      <PageHeaderSkeleton withDescription={false} />
      <Panel>
        <div className="min-w-0 space-y-3.5">
          <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-4">
            <AccountFieldSkeleton />
            <div className="grid min-w-0 items-start gap-3 border-t border-line pt-3 sm:grid-cols-2 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
              <AccountFieldSkeleton />
              <AccountFieldSkeleton />
            </div>
          </div>
          <div className="flex justify-end border-t border-line pt-3">
            <Bone className={`${controlSizeClass} w-full rounded-lg sm:w-32`} />
          </div>
        </div>
      </Panel>
    </div>
  );
}

export function LoginSkeleton() {
  return (
    <div aria-hidden="true" className="w-full max-w-100 md:max-w-3xl">
      <Panel flush>
        <div className="grid min-w-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div className="p-4 pb-2 md:p-6">
            <PageHeaderSkeleton />
          </div>
          <div className="min-w-0 space-y-3.5 p-4 md:border-l md:border-line md:p-6">
            <AccountFieldSkeleton width="w-24" />
            <AccountFieldSkeleton width="w-20" />
            <Bone className={`${controlSizeClass} w-full rounded-lg`} />
          </div>
        </div>
      </Panel>
    </div>
  );
}
