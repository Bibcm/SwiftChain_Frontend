import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useHeroImage } from '@/hooks/useHeroImage';
import { landingService } from '@/services/landingService';

jest.mock('@/services/landingService');

const mockHeroImage = {
  url: 'https://example.com/hero-image.webp',
  alt: 'SwiftChain Logistics Network',
  width: 1200,
  height: 600,
};

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe('useHeroImage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns initial loading state', () => {
    (landingService.getHeroImage as jest.Mock).mockImplementation(
      () => new Promise(() => {}),
    );

    const { result } = renderHook(() => useHeroImage(), {
      wrapper: createWrapper(),
    });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.image).toBeNull();
    expect(result.current.isError).toBe(false);
  });

  it('fetches and returns hero image data', async () => {
    (landingService.getHeroImage as jest.Mock).mockResolvedValue(mockHeroImage);

    const { result } = renderHook(() => useHeroImage(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.image).toEqual(mockHeroImage);
    expect(result.current.isError).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('handles errors gracefully', async () => {
    const error = new Error('Failed to fetch hero image');
    (landingService.getHeroImage as jest.Mock).mockRejectedValue(error);

    const { result } = renderHook(() => useHeroImage(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.isError).toBe(true);
    expect(result.current.image).toBeNull();
    expect(result.current.error).toEqual(error);
  });

  it('calls landingService.getHeroImage', async () => {
    (landingService.getHeroImage as jest.Mock).mockResolvedValue(mockHeroImage);

    renderHook(() => useHeroImage(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(landingService.getHeroImage).toHaveBeenCalled();
    });
  });
});

