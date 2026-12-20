/**
 * Thin browser-navigation helpers so components stay testable: jsdom does not
 * allow redefining `window.location`, so tests mock this module instead.
 */

export function navigateTo(path: string): void {
  if (typeof window !== 'undefined') {
    window.location.href = path;
  }
}

export function reloadPage(): void {
  if (typeof window !== 'undefined') {
    window.location.reload();
  }
}
