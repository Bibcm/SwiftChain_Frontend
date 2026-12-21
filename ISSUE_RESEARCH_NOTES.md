# Issue Research Notes

Read-only research findings for issues #1111, #1112, #1113, #1118 on `SwiftChainn/SwiftChain_Frontend`. Drafted as GitHub issue comments — not yet posted. Saved locally per AI-PR restriction pending maintainer clarification.

Note on framing: #1112, #1113, and #1118 are titled with a "Test:" prefix (test-coverage tasks); #1111 is titled "Implement:" (a build task). This distinction is folded into each draft below.

---

## Issue #1111 — Implement: SettingsExportDataDownload

Traced the current implementation: `ExportData.tsx` → `useExportData.ts` → `exportDataService.ts` → `lib/api.ts`.

- `ExportData` renders a button with loading/error/success states and a GDPR notice.
- `useExportData.exportAndDownload()` calls `exportDataService.exportUserData()` (GET `/api/export/user-data`), stamps the response with `exportDate`, then calls `generateAndDownloadJSON()` to trigger a blob download named `swiftchain-data-<YYYY-MM-DD>.json`.
- `exportDataService.ts` uses `lib/api.ts`'s `api` client, which is the one client in this codebase with both the JWT-attach and 401-redirect interceptors wired up — so auth handling here is correct.

Noting this issue is tagged "Implement:", unlike the other three ("Test:") — so this reads as a feature/build task, not test-coverage work. The flow looks functionally complete for the happy path and basic error path from static inspection. Before picking this up I'd want to confirm against the issue's acceptance criteria whether anything beyond JSON export (e.g. CSV, date-range filtering, partial export) is in scope, since the current implementation only supports a single full JSON dump — if it's already fully built, this issue may really be about adding missing coverage for it despite the "Implement:" label.

---

## Issue #1112 — Test: httpClient 401 interception

This is tagged "Test:", so the primary ask is likely coverage for 401-interception behavior — but tracing the implementation turned up a functional gap worth flagging before writing tests against it.

- `lib/api.ts` (default export `api`): attaches `Authorization: Bearer <token>` on every request, and on a `401` response clears `authToken` from localStorage and redirects to `/login`. Used by `uploadService`, `priceService`, `exportDataService`, `auditService`, `auth.service`, `adminService`.
- `services/api.ts` (named export `apiClient`): **no interceptors at all** — the file literally has a `// Configure interceptors if needed later` comment that was never acted on. Used by `deliveries.service.ts`, `deliveryWorkflowService.ts`, `qrScannerService.ts`, `shipmentHandoffService.ts`.

Net effect: requests through `apiClient` (deliveries, delivery workflow, QR scanning, shipment handoff) don't get the JWT attached automatically, and a 401 from those endpoints doesn't trigger the clear-token/redirect behavior the rest of the app relies on.

Given that, "Test: httpClient 401 interception" can really only be satisfied for `lib/api.ts` today — `services/api.ts` has no interceptor behavior to test yet. Worth deciding whether this issue should also cover fixing `services/api.ts` (consolidating to one client, or adding matching interceptors) before or alongside writing the tests, otherwise the test suite will just document that half the app's HTTP traffic isn't protected.

---

## Issue #1113 — Test: useOffline generation guard

Tagged "Test:" — but there's ambiguity in which hook it targets, which matters for what the tests should actually cover.

- `hooks/useOffline.tsx` — pure browser online/offline event hook with a debounced "back online" banner. No async fetching, so a generation/request-id guard doesn't really apply; the timeout-cancellation logic looks correct on inspection (offline events properly clear any pending "back online" timeout). There's already a test file (`useOffline.test.ts`) covering this hook's core behavior.
- `hooks/useOfflineQr.ts` — fetches a live QR payload with a 5s timeout, falls back to IndexedDB cache on failure, and re-fetches on the browser `online` event. This one has a real gap: `fetchAndCache` can be triggered independently from the mount effect and the `online` listener, guarded only by a `mountedRef` (unmount check) — there's no generation/request-id token. If `deliveryId` changes quickly, or two fetches overlap, an older in-flight response can resolve after a newer one and overwrite state with stale QR data. `useOfflineQr.test.ts` exists but (from what I've seen) doesn't exercise this overlapping-fetch race specifically.

My read is that #1113 is targeting the missing generation guard in `useOfflineQr.ts` rather than `useOffline.tsx` (which has no such guard to test, by design). If so, this issue likely needs an implementation addition (a generation counter or `AbortController`) before a meaningful regression test can be written — a test alone can't verify a guard that doesn't exist. Can confirm which hook is intended before writing anything.

---

## Issue #1118 — Test: AddressAutocomplete debounce

Tagged "Test:" — and here the gap is the coverage itself, with one implementation detail worth confirming is in scope.

- Debounce is implemented via `lodash.debounce` at 300ms in `useAddressAutocomplete`, correctly cancelled on unmount and query change. That part is testable as-is.
- However, `fetchPlaceSuggestions` (in `services/places.ts`) has no request cancellation — no `AbortController`. If an earlier keystroke's request resolves after a later one (out-of-order network responses), the UI can briefly show stale suggestions for a query the user has already changed. This is the same race-condition class as #1113's missing guard, and a debounce test alone wouldn't catch it since it's an ordering issue, not a timing one.
- There are currently **no tests at all** for `useAddressAutocomplete.ts` or `AddressAutocomplete.tsx`, unlike every other hook/service in this review which has a `__tests__` counterpart — so this issue is starting from zero coverage.

Suggest scoping this as: (1) tests for the existing debounce behavior as asked, and (2) a decision on whether the out-of-order-response gap should be fixed (`AbortController`) and tested in the same pass, or filed separately — since testing debounce alone won't surface it.
