import { renderHook, waitFor } from '@testing-library/react';
import { serviceWorkerService } from '@/services/serviceWorkerService';
import { useServiceWorkerRegistration } from '@/hooks/useServiceWorkerRegistration';

jest.mock('@/services/serviceWorkerService', () => ({
  serviceWorkerService: {
    register: jest.fn(),
  },
}));

const mockedService = jest.mocked(serviceWorkerService);

describe('useServiceWorkerRegistration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('registers the shared service worker on mount', async () => {
    mockedService.register.mockResolvedValue({} as ServiceWorkerRegistration);

    renderHook(() => useServiceWorkerRegistration());

    await waitFor(() => expect(mockedService.register).toHaveBeenCalledTimes(1));
  });

  it('keeps registration failures from breaking the page', async () => {
    mockedService.register.mockRejectedValue(new Error('registration failed'));

    expect(() => renderHook(() => useServiceWorkerRegistration())).not.toThrow();
    await waitFor(() => expect(mockedService.register).toHaveBeenCalledTimes(1));
  });
});
