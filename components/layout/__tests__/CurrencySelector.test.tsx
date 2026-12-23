import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CurrencyProvider } from '@/context/CurrencyContext';
import { CurrencySelector } from '@/components/layout/CurrencySelector';
import { currencyRateService } from '@/services/currencyRateService';

jest.mock('@/services/currencyRateService', () => ({
  currencyRateService: {
    getSupportedCurrencies: jest.fn(),
    getXlmRate: jest.fn(),
  },
}));

const mockGetSupportedCurrencies =
  currencyRateService.getSupportedCurrencies as jest.Mock;
const mockGetXlmRate = currencyRateService.getXlmRate as jest.Mock;

const FIAT_OPTIONS = [
  { code: 'NGN', name: 'Nigerian Naira' },
  { code: 'USD', name: 'US Dollar' },
  { code: 'GBP', name: 'British Pound' },
];

function renderSelector() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <CurrencyProvider>
        <CurrencySelector />
      </CurrencyProvider>
    </QueryClientProvider>
  );
}

describe('CurrencySelector', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    mockGetSupportedCurrencies.mockResolvedValue(FIAT_OPTIONS);
    mockGetXlmRate.mockImplementation(async (fiat: string) => ({
      fiat,
      xlmRate: 2,
      updatedAt: '2026-12-21T00:00:00.000Z',
    }));
  });

  it('renders the fiat options returned by the currency rate API', async () => {
    renderSelector();

    const selector = await screen.findByRole('combobox', {
      name: 'Display currency',
    });

    await waitFor(() =>
      expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
        'NGN',
        'USD',
        'GBP',
      ])
    );
    expect(selector).toBeInTheDocument();
    expect(mockGetSupportedCurrencies).toHaveBeenCalledTimes(1);
  });

  it('updates the selected display currency when the user picks another option', async () => {
    renderSelector();

    const selector = (await screen.findByRole('combobox', {
      name: 'Display currency',
    })) as HTMLSelectElement;
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3));

    fireEvent.change(selector, { target: { value: 'NGN' } });

    expect(selector.value).toBe('NGN');
    expect(localStorage.getItem('swiftchain-display-currency')).toBe('NGN');
  });

  it('shows the service error instead of stale options when the API fails', async () => {
    mockGetSupportedCurrencies.mockRejectedValue(new Error('rates unavailable'));

    renderSelector();

    expect(await screen.findByRole('alert')).toHaveTextContent('rates unavailable');
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });
});
