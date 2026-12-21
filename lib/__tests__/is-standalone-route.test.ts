import { isStandaloneRoute } from '@/lib/is-standalone-route';

describe('isStandaloneRoute', () => {
  it('treats the offline fallback as standalone with or without a trailing slash', () => {
    expect(isStandaloneRoute('/offline')).toBe(true);
    expect(isStandaloneRoute('/offline/')).toBe(true);
  });

  it('keeps every other route inside the dashboard shell', () => {
    expect(isStandaloneRoute('/')).toBe(false);
    expect(isStandaloneRoute('/dashboard')).toBe(false);
    expect(isStandaloneRoute('/offline/extra')).toBe(false);
    expect(isStandaloneRoute(null)).toBe(false);
    expect(isStandaloneRoute(undefined)).toBe(false);
  });
});
