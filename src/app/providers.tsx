'use client';

import React, { useEffect } from 'react';
import { HeroUIProvider, ToastProvider } from '@heroui/react';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import { MotionConfig, LazyMotion, domAnimation } from 'framer-motion';
import '@heroui/dom-animation';
import { ConfirmProvider } from '@/components/confirm';

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const handleChunkError = (event: ErrorEvent | PromiseRejectionEvent) => {
      const errorMsg = 'message' in event ? event.message : event.reason?.message || '';
      if (typeof errorMsg === 'string' && /Loading chunk .* failed/i.test(errorMsg)) {
        const storageKey = 'badminton_chunk_retry';
        const lastRetry = sessionStorage.getItem(storageKey);
        const now = Date.now();
        if (!lastRetry || now - Number(lastRetry) > 8000) {
          sessionStorage.setItem(storageKey, String(now));
          window.location.reload();
        }
      }
    };

    window.addEventListener('error', handleChunkError);
    window.addEventListener('unhandledrejection', handleChunkError);
    return () => {
      window.removeEventListener('error', handleChunkError);
      window.removeEventListener('unhandledrejection', handleChunkError);
    };
  }, []);

  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem>
      <LazyMotion features={domAnimation} strict={false}>
        <MotionConfig reducedMotion="user" transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
          <HeroUIProvider locale="vi-VN">
            <ToastProvider
              placement="top-right"
              toastProps={{
                classNames: {
                  base: 'rounded-lg border border-line bg-surface shadow-none',
                  title: 'whitespace-normal font-semibold text-ink',
                  description: 'text-muted',
                },
              }}
            />
            <ConfirmProvider>{children}</ConfirmProvider>
          </HeroUIProvider>
        </MotionConfig>
      </LazyMotion>
    </NextThemesProvider>
  );
}

