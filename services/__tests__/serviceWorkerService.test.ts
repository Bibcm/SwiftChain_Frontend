import { serviceWorkerService } from '@/services/serviceWorkerService';

describe('serviceWorkerService', () => {
  const register = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: true,
    });
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { register },
    });
  });


  it('registers the public worker at the app root in a secure context', async () => {
    const expectedRegistration = {} as ServiceWorkerRegistration;
    register.mockResolvedValue(expectedRegistration);

    await expect(serviceWorkerService.register()).resolves.toBe(expectedRegistration);
    expect(register).toHaveBeenCalledWith('/service-worker.js', { scope: '/' });
  });

  it('does not attempt registration when service workers are unavailable', async () => {
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: undefined,
    });

    await expect(serviceWorkerService.register()).resolves.toBeNull();
    expect(register).not.toHaveBeenCalled();
  });

  it('does not register from an insecure non-local context', async () => {
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: false,
    });

    await expect(serviceWorkerService.register()).resolves.toBeNull();
    expect(register).not.toHaveBeenCalled();
  });
});
