# Issue Research Notes

Read-only research findings for issues #1111, #1112, #1113, #1118. Drafted as GitHub issue comments — not yet posted. Saved locally per AI-PR restriction pending maintainer clarification.

---

## Issue #1111 — SettingsExportDataDownload

Traced the current implementation: `ExportData.tsx` → `useExportData.ts` → `exportDataService.ts` → `lib/api.ts`.

- `ExportData` renders a button with loading/error/success states and a GDPR notice.
- `useExportData.exportAndDownload()` calls `exportDataService.exportUserData()` (GET `/api/export/user-data`), stamps the response with `exportDate`, then calls `generateAndDownloadJSON()` to trigger a blob download named `swiftchain-data-<YYYY-MM-DD>.json`.
- `exportDataService.ts` uses `lib/api.ts`'s `api` client, which is the one client in this codebase with both the JWT-attach and 401-redirect interceptors wired up — so auth handling here is correct.

This flow looks functionally complete for the happy path and basic error path. Nothing obviously broken from static inspection. Before picking this up I'd want to confirm against the issue's acceptance criteria whether anything beyond JSON export (e.g. CSV, date-range filtering, partial export) is in scope, since the current implementation only supports a single full JSON dump.

---

## Issue #1112 — httpClient 401 interception

Found the actual bug, though it's not in the file the title implies — it's a split between two parallel HTTP clients.

- `lib/api.ts` (default export `api`): attaches `Authorization: Bearer <token>` on every request, and on a `401` response clears `authToken` from localStorage and redirects to `/login`. Used by `uploadService`, `priceService`, `exportDataService`, `auditService`, `auth.service`, `adminService`.
- `services/api.ts` (named export `apiClient`): **no interceptors at all** — the file literally has a `// Configure interceptors if needed later` comment that was never acted on. Used by `deliveries.service.ts`, `deliveryWorkflowService.ts`, `qrScannerService.ts`, `shipmentHandoffService.ts`.

Net effect: requests made through `apiClient` (deliveries, delivery workflow, QR scanning, shipment handoff) don't automatically get the JWT attached, and a 401 from any of those endpoints doesn't trigger the clear-token/redirect-to-login behavior that the rest of the app relies on.

Fix is either (a) consolidate to a single axios instance, or (b) add the same two interceptors to `services/api.ts`. Given four services already depend on `apiClient`'s current export shape, option (b) is the lower-risk change. Happy to scope this once AI-PR policy is clarified.

---

## Issue #1113 — useOffline generation guard

Two hooks share "offline" in the name, worth disambiguating:

- `hooks/useOffline.tsx` — pure browser online/offline event hook with a debounced "back online" banner. No async fetching, so a generation/request-id guard doesn't really apply; the timeout-cancellation logic looks correct on inspection (offline events properly clear any pending "back online" timeout).
- `hooks/useOfflineQr.ts` — fetches a live QR payload with a 5s timeout, falls back to IndexedDB cache on failure, and re-fetches on the browser `online` event. This one has a real gap: `fetchAndCache` can be triggered independently from the mount effect and the `online` listener, guarded only by a `mountedRef` (unmount check) — there's no generation/request-id token. If `deliveryId` changes quickly, or two fetches overlap, an older in-flight response can resolve after a newer one and overwrite state with stale QR data.

My read is that #1113 is actually targeting `useOfflineQr.ts`'s missing guard rather than `useOffline.tsx`. Suggest adding a generation counter (bump it per fetch call, ignore resolutions whose generation doesn't match current) or switching to `AbortController`. Can confirm which hook is intended before implementing.

---

## Issue #1118 — AddressAutocomplete debounce

Traced `AddressAutocomplete.tsx` → `useAddressAutocomplete.ts` → `services/places.ts`.

- Debounce is implemented via `lodash.debounce` at 300ms in `useAddressAutocomplete`, correctly cancelled on unmount and query change.
- However, `fetchPlaceSuggestions` (in `services/places.ts`) has no request cancellation — no `AbortController`. If an earlier keystroke's request resolves after a later one (out-of-order network responses), the UI can briefly show stale suggestions for a query the user has already changed. This is the same race-condition class as #1113's missing guard.
- Separately: there are **no tests** for `useAddressAutocomplete.ts` or `AddressAutocomplete.tsx`, which is inconsistent with the rest of the codebase (every other hook/service in this review has a `__tests__` counterpart).

Recommend: add an `AbortController` keyed per request in `fetchPlaceSuggestions`/`runFetch` to drop stale responses, and add the missing test coverage. Will hold off on implementation pending the AI-PR policy clarification.
