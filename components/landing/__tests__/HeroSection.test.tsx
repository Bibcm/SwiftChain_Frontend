import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HeroSection } from '@/components/landing/HeroSection';
import { landingService } from '@/services/landingService';

jest.mock('@/services/landingService');
jest.mock('next/image', () => ({
  __esModule: true,
  default: ({ src, alt, priority, ...props }: any) => (
    <img src={src} alt={alt} data-priority={priority ? 'true' : 'false'} {...props} />
  ),
}));

const mockHeroStats = [
  { id: '1', label: 'Shipments Secured', value: 10000, suffix: '+' },
  { id: '2', label: 'Value Locked', value: 50000000, suffix: 'USD' },
  { id: '3', label: 'Transactions', value: 25000, suffix: '+' },
  { id: '4', label: 'Success Rate', value: 99, suffix: '%' },
];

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

  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return Wrapper;
};

describe('HeroSection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (landingService.getHeroStats as jest.Mock).mockResolvedValue(mockHeroStats);
    (landingService.getHeroImage as jest.Mock).mockResolvedValue(mockHeroImage);
  });

  it('renders the main heading and description', () => {
    render(<HeroSection />, { wrapper: createWrapper() });

    expect(screen.getByText(/Deliver Anything\./i)).toBeInTheDocument();
    expect(screen.getByText(/Pay Only When It Arrives\./i)).toBeInTheDocument();
    expect(
      screen.getByText(/SwiftChain protects your deliveries/i),
    ).toBeInTheDocument();
  });

  it('renders navigation links', () => {
    render(<HeroSection />, { wrapper: createWrapper() });

    expect(screen.getByText('Product')).toBeInTheDocument();
    expect(screen.getByText('Fleet')).toBeInTheDocument();
    expect(screen.getByText('Pricing')).toBeInTheDocument();
    expect(screen.getByText('Docs')).toBeInTheDocument();
  });

  it('renders action buttons', () => {
    render(<HeroSection />, { wrapper: createWrapper() });

    expect(screen.getByRole('button', { name: /Secure Your Shipment/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /See How It Works/i })).toBeInTheDocument();
  });

  it('renders hero image with priority prop when image data is loaded', async () => {
    render(<HeroSection />, { wrapper: createWrapper() });

    await waitFor(() => {
      const image = screen.getByAltText('SwiftChain Logistics Network');
      expect(image).toBeInTheDocument();
      expect(image).toHaveAttribute('src', mockHeroImage.url);
      expect(image).toHaveAttribute('data-priority', 'true');
    });
  });

  it('fetches and displays hero stats', async () => {
    render(<HeroSection />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByText('Shipments Secured')).toBeInTheDocument();
      expect(screen.getByText('Value Locked')).toBeInTheDocument();
      expect(screen.getByText('Transactions')).toBeInTheDocument();
      expect(screen.getByText('Success Rate')).toBeInTheDocument();
    });
  });

  it('calls landingService.getHeroImage', async () => {
    render(<HeroSection />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(landingService.getHeroImage).toHaveBeenCalled();
    });
  });

  it('calls landingService.getHeroStats', async () => {
    render(<HeroSection />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(landingService.getHeroStats).toHaveBeenCalled();
    });
  });

  it('shows placeholder when stats are loading', () => {
    (landingService.getHeroStats as jest.Mock).mockImplementation(
      () => new Promise(() => {}),
    );

    render(<HeroSection />, { wrapper: createWrapper() });

    const skeletons = screen.getAllByRole('generic');
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it('does not render hero image when image data is not available', async () => {
    (landingService.getHeroImage as jest.Mock).mockRejectedValue(
      new Error('Failed to fetch image'),
    );

    render(<HeroSection />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.queryByAltText('SwiftChain Logistics Network')).not.toBeInTheDocument();
    });
  });

  it('renders the brand name SwiftChain', () => {
    render(<HeroSection />, { wrapper: createWrapper() });

    const brandName = screen.getByText('Swift');
    expect(brandName).toBeInTheDocument();
    expect(brandName.nextSibling?.textContent).toBe('Chain');
  });
});

