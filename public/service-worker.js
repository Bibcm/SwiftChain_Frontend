const DEFAULT_NOTIFICATION = {
  title: 'SwiftChain shipment update',
  body: 'A shipment you follow has a new status.',
  url: '/',
};

const OFFLINE_CACHE_NAME = 'swiftchain-offline-v1';
const OFFLINE_URL = '/offline';
const OFFLINE_DOCUMENT = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>SwiftChain — Offline</title></head>
  <body style="margin:0;background:#050816;color:#e2e8f0;font:16px system-ui,sans-serif">
    <main style="box-sizing:border-box;display:grid;min-height:100vh;place-content:center;gap:1rem;padding:2rem;text-align:center">
      <h1 style="margin:0;color:#67e8f9;font-size:2rem">You’re offline</h1>
      <p style="max-width:32rem;margin:0 auto;line-height:1.6">Reconnect to the internet and try your request again. No delivery or payment action was submitted.</p>
      <a href="/" style="color:#93c5fd">Return to SwiftChain</a>
    </main>
  </body>
</html>`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      try {
        await cache.add(new Request(OFFLINE_URL, { cache: 'reload' }));
      } catch {
        // A failed precache must not prevent the worker from installing.
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('swiftchain-offline-') && key !== OFFLINE_CACHE_NAME)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

// Only intercept top-level GET navigations. API calls, mutations, and
// user-specific pages are never cached by this worker.
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;

  event.respondWith(
    (async () => {
      try {
        return await fetch(request);
      } catch {
        const cache = await caches.open(OFFLINE_CACHE_NAME);
        return (
          (await cache.match(OFFLINE_URL)) ||
          new Response(OFFLINE_DOCUMENT, {
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
            status: 200,
          })
        );
      }
    })(),
  );
});

self.addEventListener('push', (event) => {
  let payload = DEFAULT_NOTIFICATION;

  if (event.data) {
    try {
      payload = { ...DEFAULT_NOTIFICATION, ...event.data.json() };
    } catch {
      payload = { ...DEFAULT_NOTIFICATION, body: event.data.text() };
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      badge: payload.badge,
      icon: payload.icon,
      tag: payload.tag || 'swiftchain-shipment-update',
      data: { url: payload.url },
      renotify: Boolean(payload.renotify),
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || '/', self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const matchingClient = clients.find((client) => client.url === targetUrl);
      if (matchingClient) {
        return matchingClient.focus();
      }
      return self.clients.openWindow(targetUrl);
    }),
  );
});
