import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { walletService, WalletBalance, BalanceCheckResult } from '../services/walletService';
import { useAuthStore } from '@/store/authStore';

interface UseWalletBalanceOptions {
  requiredAmount?: number;
  autoFetch?: boolean;
  fetchOnMount?: boolean;
}

interface UseWalletBalanceReturn {
  balance: WalletBalance | null;
  isLoading: boolean;
  error: Error | null;
  hasSufficientBalance: boolean;
  checkBalance: (amount: number) => Promise<BalanceCheckResult>;
  refetch: () => Promise<void>;
  resetBalance: () => void;
  optimisticBalance: WalletBalance | null;
}

export function useWalletBalance(options: UseWalletBalanceOptions = {}): UseWalletBalanceReturn {
  const {
    requiredAmount = 0,
    autoFetch = false,
    fetchOnMount = true,
  } = options;

  const [balance, setBalance] = useState<WalletBalance | null>(() => {
    // Initialize with cached balance for immediate display
    return walletService.getCachedBalance();
  });

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);
  const [optimisticBalance, setOptimisticBalance] = useState<WalletBalance | null>(balance);
  
  const mounted = useRef<boolean>(true);
  // Bumped per request so a slow, superseded response cannot overwrite a newer one.
  const generation = useRef<number>(0);

  const applyBalance = useCallback((next: WalletBalance | null): void => {
    setBalance(next);
    setOptimisticBalance(next);
  }, []);

  // Reset balance to null on disconnect: clears the displayed balance, the
  // optimistic balance, and the service cache so a stale balance cannot
  // reappear on remount while disconnected.
  const resetBalance = useCallback((): void => {
    walletService.clearCache();
    setBalance(null);
    setOptimisticBalance(null);
  }, []);

  // Wire useAuth's disconnect to the balance reset: disconnect clears the
  // auth store (isAuthenticated flips to false), which resets the balance.
  // Only the authenticated -> unauthenticated transition resets, so a
  // mount while already disconnected does not fight the initial fetch.
  const wasAuthenticatedRef = useRef(isAuthenticated);
  useEffect(() => {
    if (wasAuthenticatedRef.current && !isAuthenticated) {
      resetBalance();
    }
    wasAuthenticatedRef.current = isAuthenticated;
  }, [isAuthenticated, resetBalance]);

  // Check if balance is sufficient based on current balance and required amount
  const checkSufficiency = useCallback((currentBalance: WalletBalance | null, amount: number): boolean => {
    if (!currentBalance) return true; // Assume sufficient if not loaded
    return currentBalance.available >= amount;
  }, []);

  const fetchBalance = useCallback(async (forceRefresh = false): Promise<void> => {
    const request = ++generationRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const next = await walletService.fetchBalance(forceRefresh);
      if (mounted.current && generation.current === request) applyBalance(next);
    } catch (cause) {
      if (mountRef.current && generationRef.current === request) {
        setError(cause instanceof Error ? cause : new Error('Failed to fetch balance'));
        const cached = walletService.getCachedBalance();
        applyBalance(cached);
      }
    } finally {
      if (mountRef.current && generationRef.current === request) setIsLoading(false);
    }
  }, [applyBalance]);

  useEffect(() => {
    mountRef.current = true;
    if (fetchOnMount || (autoFetch && requiredAmount > 0)) {
      // Start with the modal mount, independently of its animation lifecycle.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void fetchBalance();
    }
    return () => {
      mountRef.current = false;
      generationRef.current += 1;
    };
  }, [autoFetch, fetchOnMount, requiredAmount, fetchBalance]);

  const checkBalance = useCallback(async (amount: number): Promise<BalanceCheckResult> => {
    if (balance) {
      return { hasSufficientBalance: balance.available >= amount, balance, requiredAmount: amount };
    }
    const request = ++generationRef.current;
    try {
      const result = await walletService.checkSufficientBalance(amount);
      if (mounted.current && generation.current === request) applyBalance(result.balance);
      return result;
    } finally {
      if (mountRef.current && generationRef.current === request) setIsLoading(false);
    }
  }, [balance, applyBalance]);

  const hasSufficientBalance = useMemo(
    () => balance !== null && balance.available >= requiredAmount,
    [balance, requiredAmount],
  );
  // Expose refetch method
  const refetch = useCallback(async (): Promise<void> => {
    await fetchBalance(true);
  }, [fetchBalance]);

  return {
    balance,
    isLoading,
    error,
    hasSufficientBalance,
    checkBalance,
    refetch,
    resetBalance,
    optimisticBalance,
  };
}
