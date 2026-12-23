import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { join } from 'node:path';

const workerSource = readFileSync(join(process.cwd(), 'public/service-worker.js'), 'utf8');

function loadWorker(fetchImpl: typeof fetch = fetch) {
  const listeners = new Map<string, (event: any) => void>();
  const cache = {
    add: jest.fn().mockResolvedValue(undefined),
    match: jest.fn().mockResolvedValue(null),
  };
  const cachesApi = {
    open: jest.fn().mockResolvedValue(cache),
    keys: jest.fn().mockResolvedValue(['swiftchain-offline-v1']),
    delete: jest.fn().mockResolvedValue(true),
  };
  const self = {
    addEventListener: jest.fn((type: string, listener: (event: any) => void) => {
      listeners.set(type, listener);
    }),
    clients: {
      claim: jest.fn().mockResolvedValue(undefined),
      matchAll: jest.fn().mockResolvedValue([]),
      openWindow: jest.fn(),
    },
    location: { origin: 'https://swiftchain.example' },
    registration: { showNotification: jest.fn() },
    skipWaiting: jest.fn().mockResolvedValue(undefined),
  };

  class WorkerRequest {
    constructor(
      public url: string,
      public init?: RequestInit,
    ) {}
  }

  runInNewContext(workerSource, {
    Request: WorkerRequest,
    Response,
    caches: cachesApi,
    fetch: fetchImpl,
    self,
    URL,
  });

  return { cache, cachesApi, listeners, self };
}

describe('public service worker offline navigation fallback', () => {
  it('pre-caches only the public offline route and activates the worker', async () => {
    const { cache, listeners, self } = loadWorker();
    let completion: Promise<void> | undefined;

    listeners.get('install')?.({ waitUntil: (promise: Promise<void>) => (completion = promise) });
    await completion;

    expect(cache.add).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/offline' }),
    );
    expect(self.skipWaiting).toHaveBeenCalledTimes(1);
  });

  it('returns the offline route when a navigation request cannot reach the network', async () => {
    const fallback = new Response('<h1>Cached offline route</h1>', {
      headers: { 'Content-Type': 'text/html' },
    });
    const fetchImpl = jest.fn().mockRejectedValue(new Error('offline'));
    const { cache, listeners } = loadWorker(fetchImpl as unknown as typeof fetch);
    cache.match.mockResolvedValue(fallback);

    let responsePromise: Promise<Response> | undefined;
    listeners.get('fetch')?.({
      request: { method: 'GET', mode: 'navigate' },
      respondWith: (promise: Promise<Response>) => (responsePromise = promise),
    });

    const response = await responsePromise;
    expect(await response?.text()).toContain('Cached offline route');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('does not intercept API or mutation requests', () => {
    const { listeners } = loadWorker();
    const respondWith = jest.fn();

    listeners.get('fetch')?.({
      request: { method: 'GET', mode: 'cors' },
      respondWith,
    });
    listeners.get('fetch')?.({
      request: { method: 'POST', mode: 'navigate' },
      respondWith,
    });

    expect(respondWith).not.toHaveBeenCalled();
  });
});
