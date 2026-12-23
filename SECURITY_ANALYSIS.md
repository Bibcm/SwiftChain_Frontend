# Security Analysis: authToken localStorage XSS Risk

## Current Implementation Review

### Vulnerable Pattern (Before)
**File: `lib/httpClient.ts`**
- authToken is stored in `localStorage` (client-accessible JavaScript)
- Token is read on every request via `localStorage.getItem('authToken')`
- Token is set by `sessionService.save()` after successful login
- On 401, token is removed from localStorage

**File: `services/sessionService.ts`**
- Primary storage: `localStorage.setItem(TOKEN_KEY, token)`
- Secondary storage: `document.cookie` (non-httpOnly, also vulnerable)
- Token is retrieved via `localStorage.getItem(TOKEN_KEY)`

### XSS Attack Vector
Any XSS vulnerability in the application allows:
1. Attacker script reads `authToken` from localStorage
2. Attacker exfiltrates token to their server
3. Attacker impersonates the user with stolen token
4. Attacker gains access to all protected endpoints

**CVSS Score: 7.5 (High) - Stored XSS in localStorage**

---

## Proposed Solution: httpOnly Cookie Migration

### Architecture
1. **Backend sets httpOnly, Secure, SameSite cookie** on login
2. **Frontend never touches the token** (backend handles all persistence)
3. **Axios sends cookie automatically** (browser handles it)
4. **Token is HttpOnly** - JavaScript cannot access it
5. **Token is Secure** - only sent over HTTPS
6. **Token has SameSite=Strict/Lax** - CSRF protection

### Why This Works
- JavaScript XSS cannot access httpOnly cookies
- Browser automatically sends cookie with same-origin requests
- Backend controls token lifecycle
- CSRF/XSRF token unnecessary with SameSite=Strict

---

## Implementation Plan

### Phase 1: Backend Changes Required (Communication)
The backend MUST:
1. On `/auth/login` - Set `Set-Cookie: authToken=<jwt>; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=3600`
2. On `/auth/logout` - Set `Set-Cookie: authToken=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`
3. Remove any token from response body to prevent frontend storage
4. Ensure CORS includes `credentials: 'include'` or `withCredentials: true`

### Phase 2: Frontend Changes
1. **Remove localStorage usage** from `httpClient.ts`
2. **Remove localStorage usage** from `sessionService.ts`
3. **Configure Axios** with `withCredentials: true` for automatic cookie sending
4. **Update SessionContext** to verify token via `/auth/me` only (no localStorage check)
5. **Keep session state** (user, role, auth status) in Zustand store (in-memory)
6. **Session persists** only during page load verification, cleared on page reload

### Phase 3: CSP & Additional Mitigations
1. Add `Content-Security-Policy` header (backend responsibility)
2. Add `X-Content-Type-Options: nosniff`
3. Add `X-Frame-Options: DENY` or `SAMEORIGIN`
4. Add `X-XSS-Protection: 1; mode=block`

---

## Migration Steps

### 1. Update `lib/httpClient.ts`
- Remove localStorage token retrieval from request interceptor
- Add `withCredentials: true` to Axios config
- Keep 401 response handling

### 2. Update `services/sessionService.ts`
- Remove all localStorage operations
- Remove document.cookie operations (browser handles automatically)
- Keep only in-memory session state

### 3. Update `context/SessionContext.tsx`
- Call `/auth/me` on mount to verify backend session
- Don't read localStorage
- Rely on API response to populate user state

### 4. Add CSP Configuration (backend responsibility)
- Restrict script sources
- Disable inline scripts
- Prevent XSS payload execution

---

## Security Improvements

| Concern | Before | After |
|---------|--------|-------|
| XSS Token Theft | ❌ Possible | ✅ Impossible (httpOnly) |
| Token in Response | ❌ Yes | ✅ No |
| Token Stored in JS | ❌ Yes (localStorage) | ✅ No |
| Automatic Sending | ✅ Manual | ✅ Automatic (browser) |
| CSRF Protection | ❌ None | ✅ SameSite=Strict |
| Token Expiry | ⚠️ Manual decode | ✅ Browser/Backend handles |

---

## Testing & Validation

### Unit Tests
- Mock `/auth/me` endpoint
- Verify token NOT in localStorage after login
- Verify axios sends cookies automatically

### Manual Testing
1. Login and verify authToken cookie set (DevTools → Application → Cookies)
2. Verify cookie has HttpOnly flag ✓
3. Verify cookie has Secure flag ✓
4. Verify cookie has SameSite flag ✓
5. Logout and verify cookie cleared
6. Try XSS payload: `localStorage.getItem('authToken')` returns null
7. Verify API requests include cookie automatically

### Security Testing
- XSS Injection: `<img src=x onerror="console.log(localStorage.getItem('authToken'))">`
  - Expected: null (no token accessible)
  - Before: Shows JWT token

---

## Rollback Plan
If backend cannot implement httpOnly cookies immediately:
1. Enable temporary CSP via frontend meta tag
2. Add sanitization library (DOMPurify)
3. Implement Content Security Policy strict mode
4. Use `X-Content-Type-Options: nosniff` header

**Note: This is NOT a permanent solution. httpOnly cookies must be implemented.**

---

## References
- [OWASP: Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [HTTP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [Storing sensitive data: localStorage vs httpOnly cookies](https://stackoverflow.com/questions/27067251/where-to-store-jwt-in-browser-how-to-protect-against-csrf)
- [CWE-95: Improper Neutralization of Directives in Dynamically Evaluated Code](https://cwe.mitre.org/data/definitions/95.html)

