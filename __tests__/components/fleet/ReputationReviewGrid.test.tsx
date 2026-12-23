import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReputationReviewGrid } from '@/components/fleet/ReputationReviewGrid';
import {
  useReputationReviews,
  type UseReputationReviewsResult,
} from '@/hooks/useReputationReviews';
import type { ReputationReview } from '@/types/reputationReview';

jest.mock('@/hooks/useReputationReviews');

const mockUseReputationReviews = useReputationReviews as jest.MockedFunction<
  typeof useReputationReviews
>;

const reviews: ReputationReview[] = [
  {
    id: 'r1',
    reviewerName: 'Ada Okafor',
    reviewerAvatarUrl: null,
    rating: 5,
    feedback: 'Comment from Ada Okafor',
    createdAt: '2026-10-02T10:00:00Z',
    isOnChainVerified: true,
    onChainTransactionHash: 'abc123',
  },
  {
    id: 'r2',
    reviewerName: 'Bola Ade',
    reviewerAvatarUrl: null,
    rating: 3,
    feedback: 'Comment from Bola Ade',
    createdAt: '2026-10-01T10:00:00Z',
    isOnChainVerified: false,
    onChainTransactionHash: null,
  },
];

type HookResult = ReturnType<typeof useReputationReviews>;

function result(overrides: Partial<UseReputationReviewsResult> = {}): HookResult {
  return {
    reviews,
    averageRating: 4,
    totalCount: reviews.length,
    isLoading: false,
    isFetching: false,
    error: null,
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUseReputationReviews.mockReturnValue(result());
});

describe('ReputationReviewGrid', () => {
  it('requests reviews for the driver with default filters', () => {
    render(<ReputationReviewGrid driverId="driver-1" />);
    expect(mockUseReputationReviews).toHaveBeenLastCalledWith('driver-1', {
      rating: 'all',
      fromDate: undefined,
      toDate: undefined,
      verifiedOnly: false,
    });
  });

  it('renders a card for each review with its data', () => {
    render(<ReputationReviewGrid driverId="driver-1" />);
    const cards = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(cards).toHaveLength(reviews.length);

    const first = within(cards[0]);
    expect(first.getByText('Ada Okafor')).toBeInTheDocument();
    expect(first.getByText('Comment from Ada Okafor')).toBeInTheDocument();
    expect(first.getByLabelText('5 out of 5 stars')).toBeInTheDocument();
    expect(first.getByText('On-chain')).toBeInTheDocument();
  });

  it('shows the review count and average rating', () => {
    render(<ReputationReviewGrid driverId="driver-1" />);
    expect(screen.getByText(/2 reviews/)).toBeInTheDocument();
    expect(screen.getByText(/4\.0 average/)).toBeInTheDocument();
  });

  it('passes the rating filter to the hook', async () => {
    const user = userEvent.setup();
    render(<ReputationReviewGrid driverId="driver-1" />);
    await user.selectOptions(screen.getByLabelText('Filter by rating'), '5');
    expect(mockUseReputationReviews).toHaveBeenLastCalledWith(
      'driver-1',
      expect.objectContaining({ rating: 5 }),
    );
  });

  it('passes the date range to the hook', async () => {
    const user = userEvent.setup();
    render(<ReputationReviewGrid driverId="driver-1" />);
    await user.type(screen.getByLabelText('From date'), '2026-10-01');
    await user.type(screen.getByLabelText('To date'), '2026-10-31');
    expect(mockUseReputationReviews).toHaveBeenLastCalledWith(
      'driver-1',
      expect.objectContaining({ fromDate: '2026-10-01', toDate: '2026-10-31' }),
    );
  });

  it('passes the verified-only filter to the hook', async () => {
    const user = userEvent.setup();
    render(<ReputationReviewGrid driverId="driver-1" />);
    await user.click(screen.getByLabelText('Verified only'));
    expect(mockUseReputationReviews).toHaveBeenLastCalledWith(
      'driver-1',
      expect.objectContaining({ verifiedOnly: true }),
    );
  });

  it('shows the empty state when there are no reviews', () => {
    mockUseReputationReviews.mockReturnValue(result({ reviews: [], totalCount: 0, averageRating: 0 }));
    render(<ReputationReviewGrid driverId="driver-1" />);
    expect(screen.getByText('No reviews match the current filters.')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('shows a loading state', () => {
    mockUseReputationReviews.mockReturnValue(result({ isLoading: true }));
    render(<ReputationReviewGrid driverId="driver-1" />);
    expect(screen.getByText('Loading reviews…')).toBeInTheDocument();
  });

  it('shows the error message when loading fails', () => {
    mockUseReputationReviews.mockReturnValue(result({ error: 'Failed to load reviews' }));
    render(<ReputationReviewGrid driverId="driver-1" />);
    expect(screen.getByText('Failed to load reviews')).toBeInTheDocument();
  });
});
