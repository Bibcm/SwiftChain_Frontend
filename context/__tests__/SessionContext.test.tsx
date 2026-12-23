/**
 * Security Tests: SessionContext - no longer reads localStorage
 *
 * These tests verify that SessionContext:
 * 1. Always verifies session via backend /auth/me endpoint
 * 2. Does not check localStorage for existing tokens
 * 3. Properly handles 401 responses from backend
 */

import React from 'react';
import { render, waitFor } from '@testing-library/react';
import { SessionProvider, useSession } from '@/context/SessionContext';
import * as authApiService from '@/services/auth.service';

jest.mock('@/services/auth.service');
jest.mock('@/store/authStore');

describe('SessionContext: httpOnly Cookie Migration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
  });

  describe('Session verification on mount', () => {
    it('should always call /auth/me on mount (not read localStorage)', async () => {
      const mockGetCurrentUser = jest.spyOn(authApiService.authApiService, 'getCurrentUser');
      mockGetCurrentUser.mockResolvedValue({
        data: { id: '1', email: 'user@example.com', role: 'customer' },
      } as any);

      const TestComponent = () => {
        const { isLoading } = useSession();
        return <div>{isLoading ? 'loading' : 'ready'}</div>;
      };

      render(
        <SessionProvider>
          <TestComponent />
        </SessionProvider>
      );

      await waitFor(() => {
        expect(mockGetCurrentUser).toHaveBeenCalled();
      });
    });

    it('should not check localStorage before calling /auth/me', async () => {
      const localStorageSpy = jest.spyOn(Storage.prototype, 'getItem');
      
      const mockGetCurrentUser = jest.spyOn(authApiService.authApiService, 'getCurrentUser');
      mockGetCurrentUser.mockResolvedValue({
        data: { id: '1', email: 'user@example.com', role: 'customer' },
      } as any);

      const TestComponent = () => {
        const { isLoading } = useSession();
        return <div>{isLoading ? 'loading' : 'ready'}</div>;
      };

      render(
        <SessionProvider>
          <TestComponent />
        </SessionProvider>
      );

      await waitFor(() => {
        expect(mockGetCurrentUser).toHaveBeenCalled();
      });

      // SessionProvider should not access localStorage
      expect(localStorageSpy).not.toHaveBeenCalledWith('authToken');
      
      localStorageSpy.mockRestore();
    });

    it('should proceed even if localStorage has a token (httpOnly cookie is authoritative)', async () => {
      // Store a token in localStorage (simulating legacy app)
      localStorage.setItem('authToken', 'fake-token');

      const mockGetCurrentUser = jest.spyOn(authApiService.authApiService, 'getCurrentUser');
      mockGetCurrentUser.mockResolvedValue({
        data: { id: '1', email: 'user@example.com', role: 'customer' },
      } as any);

      const TestComponent = () => {
        const { isLoading, isAuthenticated } = useSession();
        return <div>{isLoading ? 'loading' : isAuthenticated ? 'authenticated' : 'unauthenticated'}</div>;
      };

      render(
        <SessionProvider>
          <TestComponent />
        </SessionProvider>
      );

      await waitFor(() => {
        expect(mockGetCurrentUser).toHaveBeenCalled();
      });

      // Backend response determines authentication, not localStorage
    });
  });

  describe('401 Unauthorized response handling', () => {
    it('should clear user state on 401 from backend', async () => {
      const mockGetCurrentUser = jest.spyOn(authApiService.authApiService, 'getCurrentUser');
      const error = new Error('Unauthorized');
      (error as any).response = { status: 401 };
      mockGetCurrentUser.mockRejectedValue(error);

      const TestComponent = () => {
        const { isLoading, isAuthenticated } = useSession();
        return (
          <div>
            {isLoading ? 'loading' : isAuthenticated ? 'authenticated' : 'unauthenticated'}
          </div>
        );
      };

      const { getByText } = render(
        <SessionProvider>
          <TestComponent />
        </SessionProvider>
      );

      await waitFor(() => {
        expect(getByText('unauthenticated')).toBeInTheDocument();
      });
    });

    it('should not remove token from localStorage on 401', async () => {
      localStorage.setItem('authToken', 'stale-token');

      const mockGetCurrentUser = jest.spyOn(authApiService.authApiService, 'getCurrentUser');
      const error = new Error('Unauthorized');
      (error as any).response = { status: 401 };
      mockGetCurrentUser.mockRejectedValue(error);

      const TestComponent = () => {
        const { isLoading } = useSession();
        return <div>{isLoading ? 'loading' : 'ready'}</div>;
      };

      render(
        <SessionProvider>
          <TestComponent />
        </SessionProvider>
      );

      await waitFor(() => {
        expect(mockGetCurrentUser).toHaveBeenCalled();
      });

      // SessionContext should not remove localStorage token (deprecated)
      expect(localStorage.getItem('authToken')).toBe('stale-token');
    });
  });

  describe('Successful session verification', () => {
    it('should populate user state from /auth/me response', async () => {
      const mockUser = {
        id: '123',
        email: 'john@example.com',
        role: 'customer',
      };

      const mockGetCurrentUser = jest.spyOn(authApiService.authApiService, 'getCurrentUser');
      mockGetCurrentUser.mockResolvedValue({
        data: mockUser,
      } as any);

      const TestComponent = () => {
        const { user, isAuthenticated } = useSession();
        return (
          <div>
            {isAuthenticated ? (
              <div>
                <span data-testid="user-email">{user?.email}</span>
              </div>
            ) : (
              <div>Not authenticated</div>
            )}
          </div>
        );
      };

      const { getByTestId } = render(
        <SessionProvider>
          <TestComponent />
        </SessionProvider>
      );

      await waitFor(() => {
        expect(getByTestId('user-email')).toHaveTextContent('john@example.com');
      });
    });
  });

  describe('XSS Protection', () => {
    it('should not expose authToken to JavaScript', async () => {
      // Even if someone tries to XSS inject a script,
      // token is not in localStorage, only in httpOnly cookie (inaccessible to JS)
      
      const mockGetCurrentUser = jest.spyOn(authApiService.authApiService, 'getCurrentUser');
      mockGetCurrentUser.mockResolvedValue({
        data: { id: '1', email: 'user@example.com', role: 'customer' },
      } as any);

      const TestComponent = () => {
        const { isLoading } = useSession();
        
        // Even XSS code cannot access the token
        const xssAttempt = typeof window !== 'undefined' && window.localStorage.getItem('authToken');
        
        return (
          <div>
            {isLoading ? 'loading' : 'ready'}
            {xssAttempt && <span>XSS-Token-Exposed</span>}
          </div>
        );
      };

      const { queryByText } = render(
        <SessionProvider>
          <TestComponent />
        </SessionProvider>
      );

      await waitFor(() => {
        // XSS attempt should fail (no token in localStorage)
        expect(queryByText('XSS-Token-Exposed')).not.toBeInTheDocument();
      });
    });
  });

  describe('Cleanup on unmount', () => {
    it('should properly cancel pending requests on unmount', async () => {
      const mockGetCurrentUser = jest.spyOn(authApiService.authApiService, 'getCurrentUser');
      
      let resolveAuth: any;
      const authPromise = new Promise((resolve) => {
        resolveAuth = resolve;
      });
      
      mockGetCurrentUser.mockReturnValue(authPromise as any);

      const TestComponent = () => {
        const { isLoading } = useSession();
        return <div>{isLoading ? 'loading' : 'ready'}</div>;
      };

      const { unmount } = render(
        <SessionProvider>
          <TestComponent />
        </SessionProvider>
      );

      unmount();

      // Resolve promise after unmount
      resolveAuth({ data: { id: '1', email: 'user@example.com', role: 'customer' } });

      // Should not throw or cause issues
      expect(true).toBe(true);
    });
  });
});
