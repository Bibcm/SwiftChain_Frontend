'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { authService } from '@/services/authService';
import { normalizeAuthError } from '@/lib/authError';

interface LoginCredentials {
  email: string;
  password: string;
}

interface UseLoginReturn {
  values: LoginCredentials;
  errors: Record<string, string>;
  isSubmitting: boolean;
  handleChange: (name: string, value: string) => void;
  handleBlur: (name: string) => Promise<void>;
  handleSubmit: (e: React.FormEvent) => Promise<void>;
}

/**
 * useLogin — Custom hook for handling login form logic and API communication.
 * Follows the Strict Layered Architecture: Component -> Hook -> Service.
 */
export function useLogin(): UseLoginReturn {
  const router = useRouter();
  const [values, setValues] = useState<LoginCredentials>({
    email: '',
    password: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = useCallback(
    (name: string, value: string) => {
      setValues((prev) => ({ ...prev, [name]: value }));
      setErrors((prev) => {
        if (!prev[name]) return prev;
          const newErrors = { ...prev };
          delete newErrors[name];
          return newErrors;
      });
    },
    []
  );

  /**
   * Validates email format using regex pattern
   */
  const isValidEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const handleBlur = useCallback(
    async (name: string) => {
      const value = name === 'email' ? values.email : name === 'password' ? values.password : '';
      setErrors((previous) => {
        const next = { ...previous };
        if (name === 'email') {
          if (!value.trim()) next.email = 'Email is required';
          else if (!isValidEmail(value)) next.email = 'Please enter a valid email address';
          else delete next.email;
        } else if (name === 'password') {
          if (!value.trim()) next.password = 'Password is required';
          else delete next.password;
        }
        return next;
      });
    },
    [values]
  );

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();

      // Client-side validation
      const newErrors: Record<string, string> = {};

      if (!values.email || values.email.trim() === '') {
        newErrors.email = 'Email is required';
      } else if (!isValidEmail(values.email)) {
        newErrors.email = 'Please enter a valid email address';
      }

      if (!values.password || values.password.trim() === '') {
        newErrors.password = 'Password is required';
      }

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        return;
      }

      setIsSubmitting(true);

      try {
        // Call authentication service
        const response = await authService.login(values.email, values.password);

        if (response.success && response.data?.token) {
          // Backend now sets httpOnly cookie via Set-Cookie header.
          // Frontend no longer stores token in localStorage or document.cookie.
          // Session will be verified on next page load or via SessionContext.

          // Note: response.data.token is returned for backward compatibility
          // but should NOT be stored by the frontend (httpOnly cookie is used instead).
          
          // Redirect to dashboard - SessionContext will verify session on mount
          router.push('/dashboard');
        } else {
          setErrors({ form: response.message || 'Login failed' });
        }
      } catch (error: unknown) {
        setErrors({ form: normalizeAuthError(error).message });
      } finally {
        setIsSubmitting(false);
      }
    },
    [values, router]
  );

  return {
    values,
    errors,
    isSubmitting,
    handleChange,
    handleBlur,
    handleSubmit,
  };
}
