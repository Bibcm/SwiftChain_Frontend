import { renderHook, act, waitFor } from '@testing-library/react';
import { useAuth } from '@/hooks/useAuth';
import { useWalletBalance } from '@/hooks/useWalletBalance';
import { authApiService } from '@/services/auth.service';
import { walletService } from '@/services/walletService';
import { useAuthStore } from '@/store/authStore';

jest.mock('@/services/auth.service', () => ({
  authApiService: {
    getCurrentUser: jest.fn(),
  },
}));

jest.mock('@/services/walletService', () => ({
  walletService: {
    fetchBalance: jest.fn(),
    getCachedBalance: jest.fn(),
    prefetchBalance: jest.fn(),
    checkSufficientBalance: jest.fn(),
    clearCache: jest.fn(),
  },
}));

const mockGetCurrentUser = authApiService.getCurrentUser as jest.Mock;
const mockGetCachedBalance = walletService.getCachedBalance as jest.Mock;
const mockClearCache = walletService.clearCache as jest.Mock;

const USER = { id: 'u1', email: 'user@example.com', role: 'Customer' as const };

describe('useAuth — disconnect', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    act(() => {
      useAuthStore.getState().clearUser();
    });
    mockGetCurrentUser.mockResolvedValue({
      data: { id: USER.id, email: USER.email, role: 'customer' },
    });
  });

  it('starts unauthenticated when there is no token', async () => {
    const { result } = renderHook(() => useAuth());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
  });

  it('disconnect removes the token and clears the user', async () => {
    localStorage.setItem('authToken', 'test-token');
    act(() => {
      useAuthStore.getState().setUser(USER);
    });

    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));

    act(() => {
      result.current.disconnect();
    });

    expect(localStorage.getItem('authToken')).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
  });

  it('disconnect resets the wallet balance to null', async () => {
    const BALANCE = {
      available: 250,
      locked: 25,
      pending: 10,
      total: 285,
      currency: 'USD',
    };
    mockGetCachedBalance.mockReturnValue(BALANCE);
    localStorage.setItem('authToken', 'test-token');
    act(() => {
      useAuthStore.getState().setUser(USER);
    });

    const { result } = renderHook(() => ({
      auth: useAuth(),
      wallet: useWalletBalance({ fetchOnMount: false }),
    }));
    await waitFor(() => expect(result.current.auth.isAuthenticated).toBe(true));
    expect(result.current.wallet.balance).toEqual(BALANCE);
    expect(result.current.wallet.optimisticBalance).toEqual(BALANCE);

    act(() => {
      result.current.auth.disconnect();
    });

    expect(result.current.auth.isAuthenticated).toBe(false);
    expect(localStorage.getItem('authToken')).toBeNull();
    expect(result.current.wallet.balance).toBeNull();
    expect(result.current.wallet.optimisticBalance).toBeNull();
    expect(mockClearCache).toHaveBeenCalled();
  });
});
