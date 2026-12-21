import { render, screen } from '@testing-library/react';
import { OfflineFallback } from '@/components/offline/OfflineFallback';

describe('OfflineFallback', () => {
  it('explains that payment and delivery actions are not submitted offline', () => {
    render(<OfflineFallback />);

    expect(screen.getByRole('heading', { name: 'You’re offline' })).toBeInTheDocument();
    expect(screen.getByText(/no delivery or payment action was submitted/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Return to SwiftChain' })).toHaveAttribute('href', '/');
  });
});
