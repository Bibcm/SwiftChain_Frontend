import axios, {
  type AxiosError,
  type AxiosInstance,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { normalizeApiPath, track } from '@/lib/analytics';
import { env } from '@/config/env';

export const AUTH_REQUIRED_EVENT = 'swiftchain:auth-required';

function notifyAuthRequired() {
  if (typeof window === 'undefined') return;

  window.dispatchEvent(
    new CustomEvent(AUTH_REQUIRED_EVENT, {
      detail: { status: 401 },
    }),
  );
}

/**
 * The application's single HTTP client. Services should import this module
 * instead of importing Axios directly so cross-cutting HTTP behaviour remains
 * consistent.
 *
 * Security: This client is configured with `withCredentials: true` to automatically
 * send httpOnly cookies (set by the backend) with same-origin requests.
 * The authToken is NO LONGER stored in localStorage (XSS vulnerability).
 * Backend must set: Set-Cookie: authToken=<jwt>; HttpOnly; Secure; SameSite=Strict
 */
const httpClient: AxiosInstance = axios.create?.({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? '',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true, // Send cookies with all requests
}) || axios;

httpClient.defaults.headers.common['Content-Type'] = 'application/json';
httpClient.defaults.withCredentials = true; // Ensure credentials sent with requests

// Jest's automatic Axios mock does not provide interceptor managers. Guarding
// their registration keeps services easy to unit test while production always
// receives the complete pipeline.
if (httpClient.interceptors?.request && httpClient.interceptors?.response) {
  // Request interceptor: NO LONGER manually adds authToken from localStorage.
  // The browser automatically sends httpOnly cookies with all requests when
  // withCredentials is true.
  httpClient.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      // Authorization header is NOT set here anymore.
      // Backend's httpOnly cookie is sent automatically by the browser.
      return config;
    },
    (error: AxiosError) => Promise.reject(error),
  );

  httpClient.interceptors.response.use(
    (response: AxiosResponse) => response,
    (error: AxiosError) => {
      if (!axios.isCancel?.(error)) {
        track('api_request_failed', {
          method: (error.config?.method ?? 'get').toUpperCase(),
          path: normalizeApiPath(error.config?.url),
          status: error.response?.status ?? 'network_error',
        });
      }

      // 401 Unauthorized: Backend cleared the httpOnly cookie.
      // Frontend session is cleared by notifying listeners.
      if (error.response?.status === 401 && typeof window !== 'undefined') {
        notifyAuthRequired();
      }

      return Promise.reject(error);
    },
  );
}

export default httpClient;
export const isAxiosError: typeof axios.isAxiosError = (payload) => axios.isAxiosError(payload);
export const isCancel: typeof axios.isCancel = (value) => axios.isCancel(value);
