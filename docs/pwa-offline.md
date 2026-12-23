# Progressive web app and offline fallback

The web app manifest lives at `public/manifest.json` and is linked through the root
layout metadata. It references 192×192 and 512×512 PNG icons plus a scalable SVG in
`public/icons/`.

Service-worker setup follows the Component → Hook → Service flow:

- `components/pwa/ServiceWorkerRegistration.tsx` is mounted by the normal `AppShell` path.
- `hooks/useServiceWorkerRegistration.ts` registers on the client and treats failure as a
  non-blocking enhancement.
- `services/serviceWorkerService.ts` checks browser support, secure-context requirements, and
  secure-context requirements before registering `public/service-worker.js`.

The worker retains push-notification handling and uses network-first behavior for top-level GET
navigations. On network failure, it serves the static `/offline` route cached during installation.
It does not cache API responses, authenticated pages, or mutation requests. The fallback route is
`app/offline/page.tsx`; `AppShell` bypasses dashboard widgets and providers on that route so the
cached document stays public, minimal, and independent of runtime data.

For local install-prompt and offline verification, run the app on localhost, open it in a
supported browser, confirm the manifest and worker in DevTools, then disconnect network access and
navigate to another page. The worker caches only the public offline route, so it does not serve stale
application bundles during development.

# Support translations

Support-facing UI copy is held in the locale JSON files in `locales/`. `lib/languageService.ts`
provides the typed `t(key, locale)` lookup and placeholder interpolation. FAQ questions and
answers remain backend responses from `/api/faq`; the locale dictionaries contain presentation
copy only, not fallback or mock FAQ content.

The support FAQ and contact form use the shared language context and lookup service. Validation
messages use the active locale as well. Dependabot reads the root pnpm workspace lockfile and opens
grouped minor/patch updates weekly according to `.github/dependabot.yml`.
