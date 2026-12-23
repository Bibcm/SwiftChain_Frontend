/**
 * Routes that render their own full-page document and must not inherit the
 * dashboard shell (navigation, providers, widgets or footer). The offline
 * fallback is cached by the service worker, so it has to stay minimal and
 * public.
 */
const STANDALONE_ROUTES = new Set(['/offline']);

export function isStandaloneRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return STANDALONE_ROUTES.has(normalized);
}
