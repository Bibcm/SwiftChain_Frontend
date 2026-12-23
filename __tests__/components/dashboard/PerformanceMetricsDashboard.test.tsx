import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PerformanceMetricsDashboard } from '@/components/dashboard/PerformanceMetricsDashboard';
import { analyticsService } from '@/services/analyticsService';
import type { AnalyticsResponse, FleetAnalytics, PerformanceMetrics } from '@/types/analytics';

jest.mock('@/services/analyticsService', () => ({
  analyticsService: { getFleetAnalytics: jest.fn() },
}));

const mockGetFleetAnalytics = analyticsService.getFleetAnalytics as jest.Mock;

const fleet: FleetAnalytics = {
  period: '30d',
  utilizationRate: 82,
  onTimeRate: 94,
  totalMiles: 12_500,
  fuelEfficiency: 9.1,
  costPerMile: 1.4,
  activeVehicles: 18,
  totalVehicles: 22,
  utilizationTrend: [],
  deliveryTrend: [],
  statusBreakdown: [],
  recentEvents: [],
};

const performance: PerformanceMetrics = {
  averageDeliveryTime: 4.2,
  deliverySuccessRate: 96.4,
  customerSatisfaction: 4.7,
  operatingCost: 18_400,
  activeDeliveries: 42,
  completedDeliveries: 1205,
  performanceTrend: [],
  costTrend: [],
};

const response: AnalyticsResponse = { fleet, performance };

function wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
  );
}

describe('PerformanceMetricsDashboard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetFleetAnalytics.mockResolvedValue(response);
  });

  it('renders a loading status, KPI cards and widget sections', async () => {
    render(<PerformanceMetricsDashboard />, { wrapper });

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Performance metrics' }),
    ).toBeInTheDocument();

    expect(await screen.findByText('Delivery success')).toBeInTheDocument();
    expect(screen.getByText('Average delivery time')).toBeInTheDocument();
    expect(screen.getByText('Customer satisfaction')).toBeInTheDocument();
    expect(screen.getByText('Operating cost')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Service quality trend chart' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Operating cost trend chart' })).toBeInTheDocument();
  });

  it('shows the error and refreshes on retry', async () => {
    mockGetFleetAnalytics
      .mockRejectedValueOnce(new Error('Metrics unavailable'))
      .mockResolvedValueOnce(response);

    render(<PerformanceMetricsDashboard />, { wrapper });

    expect(await screen.findByRole('alert')).toHaveTextContent('Metrics unavailable');

    fireEvent.click(screen.getByRole('button', { name: /refresh/i }));

    await waitFor(() =>
      expect(screen.getByText('Delivery success')).toBeInTheDocument(),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
