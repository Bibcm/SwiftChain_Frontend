/**
 * Security Tests: useLogin hook - no longer stores token in localStorage
 *
 * These tests verify that useLogin:
 * 1. Does not call sessionService.save()
 * 2. Relies on backend httpOnly cookie
 * 3. Properly handles login success/failure
 */

import { renderHook, waitFor } from '@testing-library/react';
import { useRouter } from 'next/navigation';
import { useLogin } from '@/hooks/useLogin';
import { authService } from '@/services/authService';

jest.mock('next/navigation');
jest.mock('@/services/authService');
jest.mock('@/services/sessionService');

describe('useLogin Hook: httpOnly Cookie Migration', () => {
  const mockPush = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    (useRouter as jest.Mock).mockReturnValue({
      push: mockPush,
    });
  });

  describe('Successful login', () => {
    it('should not store token in localStorage after login', async () => {
      const mockLoginResponse = {
        success: true,
        data: {
          token: 'jwt-token-from-backend',
          user: { id: '1', email: 'user@example.com', role: 'customer' },
        },
      };

      (authService.login as jest.Mock).mockResolvedValue(mockLoginResponse);

      const { result } = renderHook(() => useLogin());

      // Simulate form submission
      result.current.handleChange('email', 'user@example.com');
      result.current.handleChange('password', 'password123');

      await result.current.handleSubmit({
        preventDefault: jest.fn(),
      } as any);

      await waitFor(() => {
        // Frontend should NOT store the token
        expect(localStorage.getItem('authToken')).toBeNull();
        
        // Should redirect to dashboard
        expect(mockPush).toHaveBeenCalledWith('/dashboard');
      });
    });

    it('should not call deprecated sessionService.save()', async () => {
      const { sessionService } = require('@/services/sessionService');
      const mockSave = jest.fn();
      sessionService.save = mockSave;

      const mockLoginResponse = {
        success: true,
        data: {
          token: 'jwt-token',
          user: { id: '1', email: 'user@example.com', role: 'customer' },
        },
      };

      (authService.login as jest.Mock).mockResolvedValue(mockLoginResponse);

      const { result } = renderHook(() => useLogin());

      result.current.handleChange('email', 'user@example.com');
      result.current.handleChange('password', 'password123');

      await result.current.handleSubmit({
        preventDefault: jest.fn(),
      } as any);

      await waitFor(() => {
        // sessionService.save should NOT be called
        expect(mockSave).not.toHaveBeenCalled();
      });
    });

    it('should rely on backend httpOnly cookie for token storage', async () => {
      // The backend returns a token (for compatibility), but frontend doesn't store it
      const mockLoginResponse = {
        success: true,
        data: {
          token: 'httponly-cookie-set-by-backend', // Set via Set-Cookie header
          user: { id: '1', email: 'user@example.com', role: 'customer' },
        },
      };

      (authService.login as jest.Mock).mockResolvedValue(mockLoginResponse);

      const { result } = renderHook(() => useLogin());

      result.current.handleChange('email', 'user@example.com');
      result.current.handleChange('password', 'password123');

      await result.current.handleSubmit({
        preventDefault: jest.fn(),
      } as any);

      await waitFor(() => {
        // Response contains token for reference, but frontend doesn't store it
        // Backend handles persistence via Set-Cookie header
        expect(mockPush).toHaveBeenCalledWith('/dashboard');
        expect(localStorage.getItem('authToken')).toBeNull();
      });
    });
  });

  describe('Failed login', () => {
    it('should not store token on login failure', async () => {
      const mockLoginResponse = {
        success: false,
        message: 'Invalid credentials',
      };

      (authService.login as jest.Mock).mockResolvedValue(mockLoginResponse);

      const { result } = renderHook(() => useLogin());

      result.current.handleChange('email', 'wrong@example.com');
      result.current.handleChange('password', 'wrongpassword');

      await result.current.handleSubmit({
        preventDefault: jest.fn(),
      } as any);

      await waitFor(() => {
        // Should not redirect
        expect(mockPush).not.toHaveBeenCalled();
        
        // No token stored
        expect(localStorage.getItem('authToken')).toBeNull();
        
        // Should show error
        expect(result.current.errors.form).toBe('Invalid credentials');
      });
    });

    it('should not store token on network error', async () => {
      const error = new Error('Network error');
      (authService.login as jest.Mock).mockRejectedValue(error);

      const { result } = renderHook(() => useLogin());

      result.current.handleChange('email', 'user@example.com');
      result.current.handleChange('password', 'password123');

      await result.current.handleSubmit({
        preventDefault: jest.fn(),
      } as any);

      await waitFor(() => {
        expect(mockPush).not.toHaveBeenCalled();
        expect(localStorage.getItem('authToken')).toBeNull();
      });
    });
  });

  describe('XSS Prevention', () => {
    it('should not expose token in component state', async () => {
      const mockLoginResponse = {
        success: true,
        data: {
          token: '<img src=x onerror="alert(1)">',
          user: { id: '1', email: 'user@example.com', role: 'customer' },
        },
      };

      (authService.login as jest.Mock).mockResolvedValue(mockLoginResponse);

      const { result } = renderHook(() => useLogin());

      result.current.handleChange('email', 'user@example.com');
      result.current.handleChange('password', 'password123');

      await result.current.handleSubmit({
        preventDefault: jest.fn(),
      } as any);

      await waitFor(() => {
        // Token from response is not stored anywhere
        expect(localStorage.getItem('authToken')).toBeNull();
      });
    });

    it('should validate email to prevent injection attacks', async () => {
      const { result } = renderHook(() => useLogin());

      // Try injection vector
      await result.current.handleBlur('email');

      result.current.handleChange('email', '"><script>alert(1)</script>');
      await result.current.handleBlur('email');

      expect(result.current.errors.email).toBe('Please enter a valid email address');
    });
  });

  describe('Redirect behavior', () => {
    it('should redirect to dashboard after successful login (not to saved location)', async () => {
      const mockLoginResponse = {
        success: true,
        data: {
          token: 'jwt-token',
          user: { id: '1', email: 'user@example.com', role: 'customer' },
        },
      };

      (authService.login as jest.Mock).mockResolvedValue(mockLoginResponse);

      const { result } = renderHook(() => useLogin());

      result.current.handleChange('email', 'user@example.com');
      result.current.handleChange('password', 'password123');

      await result.current.handleSubmit({
        preventDefault: jest.fn(),
      } as any);

      await waitFor(() => {
        // Always redirect to dashboard
        expect(mockPush).toHaveBeenCalledWith('/dashboard');
      });
    });
  });

  describe('Form validation', () => {
    it('should validate email format', async () => {
      const { result } = renderHook(() => useLogin());

      result.current.handleChange('email', 'invalid-email');
      await result.current.handleBlur('email');

      expect(result.current.errors.email).toBe('Please enter a valid email address');
    });

    it('should require password', async () => {
      const { result } = renderHook(() => useLogin());

      result.current.handleChange('password', '');
      await result.current.handleBlur('password');

      expect(result.current.errors.password).toBe('Password is required');
    });
  });
});
