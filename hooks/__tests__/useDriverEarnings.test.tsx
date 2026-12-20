import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';
import { useDriverEarnings } from '@/hooks/useDriverEarnings';
import { driverEarningsService } from '@/services/driverEarningsService';
import { fxService } from '@/services/fxService';
import { invalidateWalletData } from '@/lib/cacheInvalidation';
import { toast } from 'sonner';
import type { DriverEarningsSummary, DriverPayout } from '@/types/driverEarnings';

jest.mock('@/services/driverEarningsService', () => ({
  driverEarningsService: {
    getSummary: jest.fn(),
    getPayouts: jest.fn(),
    exportPayouts: jest.fn(),
    requestWithdrawal: jest.fn(),
    validateWithdrawal: jest.fn(),
    subscribeToUpdates: jest.fn(),
  },
}));

jest.mock('@/services/fxService', () => ({
  fxService: { getNgnXlmRate: jest.fn() },
  formatNgn: (value: number) => `₦${value.toFixed(2)}`,
}));

jest.mock('@/lib/cacheInvalidation', () => ({
  invalidateWalletData: jest.fn(),
}));

jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const mockService = driverEarningsService as jest.Mocked<typeof driverEarningsService>;
const mockFx = fxService as jest.Mocked<typeof fxService>;
const mockInvalidate = invalidateWalletData as jest.Mock;
const mockToast = toast as jest.Mocked<typeof toast>;

const summaryFixture: DriverEarningsSummary = {
  availableXlm: 1250.5,
  pendingEscrowXlm: 320,
  lifetimeEarningsXlm: 8940.75,
  pendingEscrowCount: 2,
  updatedAt: '2026-09-28T10:00:00.000Z',
};

const payoutsFixture: DriverPayout[] = [
  {
    id: 'payout-1',
    amountXlm: 400,
    destination: 'GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H',
    status: 'completed',
    txHash: 'b3c4d5e6f7a8',
    createdAt: '2026-09-27T09:00:00.000Z',
  },
];

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children);
  };
}

describe('useDriverEarnings', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockService.getSummary.mockResolvedValue(summaryFixture);
    mockService.getPayouts.mockResolvedValue(payoutsFixture);
    mockService.subscribeToUpdates.mockReturnValue(jest.fn());
    mockFx.getNgnXlmRate.mockResolvedValue({ ngnPerXlm: 1000 });
  });

  it('loads the earnings summary and payouts', async () => {
    const { result } = renderHook(() => useDriverEarnings(), { wrapper: createWrapper() });

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.summary).toEqual(summaryFixture);
    expect(result.current.payouts).toEqual(payoutsFixture);
    expect(result.current.error).toBeNull();
    expect(result.current.payoutsError).toBeNull();
  });

  it('exposes fiat equivalents when an FX rate is available', async () => {
    const { result } = renderHook(() => useDriverEarnings(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.fiat.available).not.toBeNull());
    expect(result.current.fiat.available).toBe('₦1250500.00');
    expect(result.current.fiat.pendingEscrow).toBe('₦320000.00');
    expect(result.current.fiat.lifetimeEarnings).toBe('₦8940750.00');
  });

  it('reports summary and payout errors separately', async () => {
    mockService.getSummary.mockRejectedValueOnce(new Error('Earnings down'));
    mockService.getPayouts.mockRejectedValueOnce(new Error('Payout history unavailable'));

    const { result } = renderHook(() => useDriverEarnings(), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.error).toBe('Earnings down');
      expect(result.current.payoutsError).toBe('Payout history unavailable');
    });
    expect(result.current.summary).toBeNull();
    expect(result.current.payouts).toEqual([]);
  });

  it('exports the loaded payouts', async () => {
    const { result } = renderHook(() => useDriverEarnings(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.payouts).toEqual(payoutsFixture));

    result.current.exportPayouts();

    expect(mockService.exportPayouts).toHaveBeenCalledWith(payoutsFixture);
  });

  it('delegates withdrawal validation to the service with the available balance', async () => {
    const { result } = renderHook(() => useDriverEarnings(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.summary).toEqual(summaryFixture));

    result.current.validateWithdrawal(100, 'GDEST');

    expect(mockService.validateWithdrawal).toHaveBeenCalledWith(100, 1250.5, 'GDEST');
  });

  it('submits a withdrawal and refreshes wallet data on success', async () => {
    mockService.validateWithdrawal.mockReturnValue({ isValid: true });
    mockService.requestWithdrawal.mockResolvedValue(payoutsFixture[0]);

    const { result } = renderHook(() => useDriverEarnings(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let ok = false;
    await act(async () => {
      ok = await result.current.withdraw({ amountXlm: 100, destination: 'GDEST' });
    });

    expect(ok).toBe(true);
    expect(mockService.requestWithdrawal).toHaveBeenCalledWith({
      amountXlm: 100,
      destination: 'GDEST',
    });
    expect(mockToast.success).toHaveBeenCalled();
    expect(mockInvalidate).toHaveBeenCalled();
  });

  it('rejects an invalid withdrawal without calling the API', async () => {
    mockService.validateWithdrawal.mockReturnValue({
      isValid: false,
      error: 'Insufficient balance',
    });

    const { result } = renderHook(() => useDriverEarnings(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let ok = true;
    await act(async () => {
      ok = await result.current.withdraw({ amountXlm: 999999, destination: 'GDEST' });
    });

    expect(ok).toBe(false);
    expect(mockService.requestWithdrawal).not.toHaveBeenCalled();
    expect(mockToast.error).toHaveBeenCalledWith('Insufficient balance');
  });

  it('surfaces a failed withdrawal', async () => {
    mockService.validateWithdrawal.mockReturnValue({ isValid: true });
    mockService.requestWithdrawal.mockRejectedValue(new Error('Withdrawal failed'));

    const { result } = renderHook(() => useDriverEarnings(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let ok = true;
    await act(async () => {
      ok = await result.current.withdraw({ amountXlm: 100, destination: 'GDEST' });
    });

    expect(ok).toBe(false);
    expect(mockToast.error).toHaveBeenCalledWith('Withdrawal failed');
  });

  it('refresh invalidates wallet data', async () => {
    const { result } = renderHook(() => useDriverEarnings(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.refresh();
    });

    expect(mockInvalidate).toHaveBeenCalled();
  });

  it('subscribes to backend updates and unsubscribes on unmount', () => {
    const unsubscribe = jest.fn();
    mockService.subscribeToUpdates.mockReturnValue(unsubscribe);

    const { unmount } = renderHook(() => useDriverEarnings(), { wrapper: createWrapper() });

    expect(mockService.subscribeToUpdates).toHaveBeenCalledWith(expect.any(Function));
    unmount();
    expect(unsubscribe).toHaveBeenCalled();
  });
});
