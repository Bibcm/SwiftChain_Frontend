import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

export type UserRole =
  | 'Customer'
  | 'Driver'
  | 'Admin'
  | 'Fleet Operator';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
}

interface AuthActions {
  setUser: (user: AuthUser) => void;
  clearUser: () => void;
}

type AuthStore = AuthState & AuthActions;

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
};

export const useAuthStore = create<AuthStore>()(
  devtools(
    (set) => ({
      ...initialState,

      setUser: (user: AuthUser) => set({ user, isAuthenticated: true }, false, 'auth/setUser'),
      clearUser: () => set(initialState, false, 'auth/clearUser'),
    }),
    { name: 'AuthStore', enabled: process.env.NODE_ENV !== 'production' },
  ),
);

// Stable, memoized selectors for use with useAuthStore(selector).
// Returning primitives or stable references avoids unnecessary re-renders
// under zustand v4's strict equality (Object.is) comparison.
export const selectUser = (state: AuthStore): AuthUser | null => state.user;
export const selectIsAuthenticated = (state: AuthStore): boolean => state.isAuthenticated;
export const selectUserRole = (state: AuthStore): UserRole | null => state.user?.role ?? null;
export const selectSetUser = (state: AuthStore): AuthActions['setUser'] => state.setUser;
export const selectClearUser = (state: AuthStore): AuthActions['clearUser'] => state.clearUser;
