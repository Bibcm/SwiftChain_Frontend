'use client';
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@/components/shared/ThemeProvider';
import { useForcedTheme } from '@/hooks/useForcedTheme';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { CurrencyProvider } from '@/context/CurrencyContext';
import { SessionProvider } from '@/context/SessionContext';

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            refetchOnWindowFocus: true,
          },
        },
      })
  );

  const { forcedTheme } = useForcedTheme();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" forcedTheme={forcedTheme}>
        <LanguageProvider>
          <SessionProvider>
            <CurrencyProvider>{children}</CurrencyProvider>
          </SessionProvider>
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}