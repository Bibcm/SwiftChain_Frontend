/**
 * sessionService — manages session persistence and token lifecycle.
 *
 * SECURITY UPDATE: This service NO LONGER uses localStorage or document.cookie.
 * Token is now managed entirely by the backend as an httpOnly, Secure, SameSite cookie.
 * 
 * The browser automatically sends this cookie with all same-origin requests
 * when withCredentials is enabled in Axios.
 * 
 * Frontend responsibility:
 * - Verify backend session on app load via GET /auth/me
 * - Maintain user state in Zustand store (in-memory)
 * - Clear state on logout/401
 */

export const sessionService = {
  /**
   * @deprecated - Token is now managed by httpOnly cookie.
   * Use AuthContext to check isAuthenticated instead.
   */
  getToken(): string | null {
    // Token is not accessible to JavaScript (httpOnly cookie).
    // This method returns null to prevent legacy code from attempting
    // to retrieve tokens from localStorage.
    return null;
  },

  /**
   * @deprecated - Token is now set by backend via Set-Cookie header.
   * This method is kept for backward compatibility but does nothing.
   */
  save(token: string, role?: string) {
    // Backend now handles token persistence via httpOnly cookie.
    // Frontend no longer needs to store tokens.
    // User role should be fetched from /auth/me endpoint.
    console.debug('[sessionService] Token persistence handled by backend httpOnly cookie.');
  },

  /**
   * @deprecated - Use AuthContext.signOut() instead.
   * Token is cleared by backend on /auth/logout via Set-Cookie with Max-Age=0.
   */
  clear() {
    // Backend clears the httpOnly cookie on logout.
    // Frontend session state is cleared by AuthContext/SessionProvider.
    console.debug('[sessionService] Session clearing handled by backend.');
  },
};
