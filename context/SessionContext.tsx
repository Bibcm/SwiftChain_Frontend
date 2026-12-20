'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuthStore, type AuthUser, type UserRole } from '@/store/authStore';
import { authApiService } from '@/services/auth.service';
import { hasAnyRole } from '@/lib/rbac';

export type SessionStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface SessionContextValue {
  user: AuthUser | null;
  role: UserRole | null;
  status: SessionStatus;
  isAuthenticated: boolean;
  /** True only while the initial session check is in flight. */
  isLoading: boolean;
  hasRole: (roles: UserRole | readonly UserRole[]) => boolean;
  signOut: () => void;
}

const API_TO_STORE_ROLE: Record<string, UserRole> = {
  customer: 'Customer',
  driver: 'Driver',
  admin: 'Admin',
};

const SessionContext = createContext<SessionContextValue | null>(null);

function readToken(): string | null {
  // Token is NOT stored in localStorage anymore (XSS vulnerability).
  // Session is verified via /auth/me endpoint on mount.
  return null;
}

function discardToken(): void {
  // Token is managed by backend httpOnly cookie.
  // Backend clears it via Set-Cookie with Max-Age=0 on logout.
  // Frontend does not need to remove it.
}

/**
 * Verifies the backend session on mount by calling GET /auth/me.
 * This endpoint uses the httpOnly cookie (automatically sent by browser)
 * to verify the user's session. The token itself is never exposed to JavaScript.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setUser = useAuthStore((s) => s.setUser);
  const clearUser = useAuthStore((s) => s.clearUser);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    // Always attempt to verify session on mount.
    // The backend will check the httpOnly cookie and respond accordingly.
    authApiService
      .getCurrentUser()
      .then((res) => {
        if (cancelled) return;
        if (res.data) {
          const role: UserRole = API_TO_STORE_ROLE[res.data.role] ?? 'Customer';
          setUser({ id: res.data.id, email: res.data.email, role });
        } else {
          clearUser();
        }
      })
      .catch(() => {
        if (cancelled) return;
        // Backend returned 401 or error - no valid session.
        discardToken();
        clearUser();
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [setUser, clearUser]);

  const signOut = useCallback(() => {
    discardToken();
    clearUser();
  }, [clearUser]);

  const role = user?.role ?? null;

  const value = useMemo<SessionContextValue>(
    () => ({
      user,
      role,
      status: isLoading ? 'loading' : isAuthenticated ? 'authenticated' : 'unauthenticated',
      isAuthenticated,
      isLoading,
      hasRole: (roles) => hasAnyRole(role, roles),
      signOut,
    }),
    [user, role, isAuthenticated, isLoading, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return ctx;
}
