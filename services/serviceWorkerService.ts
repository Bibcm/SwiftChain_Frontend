const SERVICE_WORKER_URL = '/service-worker.js';
const SERVICE_WORKER_SCOPE = '/';

function isServiceWorkerSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator.serviceWorker?.register === 'function' &&
    window.isSecureContext
  );
}

export const serviceWorkerService = {
  isSupported: isServiceWorkerSupported,

  async register(): Promise<ServiceWorkerRegistration | null> {
    if (!isServiceWorkerSupported()) return null;
    return navigator.serviceWorker.register(SERVICE_WORKER_URL, {
      scope: SERVICE_WORKER_SCOPE,
    });
  },
};
