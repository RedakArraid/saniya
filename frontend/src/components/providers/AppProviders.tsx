'use client';

import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import type { PublicSettings } from '@/lib/types';
import { StoreProvider } from './StoreContext';
import { CookieBanner } from '@/components/layout/CookieBanner';

export function AppProviders({
  children,
  initialSettings,
}: {
  children: React.ReactNode;
  initialSettings: PublicSettings;
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <StoreProvider initialSettings={initialSettings}>
        {children}
        <CookieBanner />
        <Toaster
          position="bottom-right"
          richColors
          toastOptions={{
            style: {
              fontFamily: 'var(--font-manrope), system-ui, sans-serif',
            },
          }}
        />
      </StoreProvider>
    </QueryClientProvider>
  );
}
