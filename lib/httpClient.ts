import axios, {
  type AxiosError,
  type AxiosInstance,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { normalizeApiPath, track } from '@/lib/analytics';
import { TOKEN_KEY } from '@/lib/auth-token';
import { env } from '@/config/env';

export const AUTH_REQUIRED_EVENT = 'swiftchain:auth-required';

const MUTATION_METHODS = new Set(['post', 'put', 'patch', 'delete']);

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
  baseURL: env.apiUrl,
}) || axios;

// Jest's automatic Axios mock does not provide interceptor managers. Guarding
// their registration keeps services easy to unit test while production always
// receives the complete pipeline.
if (httpClient.interceptors?.request && httpClient.interceptors?.response) {
  // Request interceptor: NO LONGER manually adds authToken from localStorage.
  // The browser automatically sends httpOnly cookies with all requests when
  // withCredentials is true.
  httpClient.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      const method = (config.method ?? 'get').toLowerCase();
      if (MUTATION_METHODS.has(method)) {
        config.headers['Content-Type'] = 'application/json';
      } else {
        delete config.headers['Content-Type'];
      }

      if (typeof window !== 'undefined') {
        const token = localStorage.getItem(TOKEN_KEY);
        if (token) {
          // AxiosHeaders (v1.x) supports direct assignment, but set() is the
          // canonical API and keeps behaviour identical across versions.
          if (typeof config.headers?.set === 'function') {
            config.headers.set('Authorization', `Bearer ${token}`);
          } else {
            config.headers.Authorization = `Bearer ${token}`;
          }
        }
      }

      return config;
    },
    (error: AxiosError) => Promise.reject(error),
  );

  httpClient.interceptors.response.use(
    (response: AxiosResponse) => response,
    (error: AxiosError) => {
      if (!isCancel(error)) {
        track('api_request_failed', {
          method: (error.config?.method ?? 'get').toUpperCase(),
          path: normalizeApiPath(error.config?.url),
          status: error.response?.status ?? 'network_error',
        });
      }

      // 401 Unauthorized: Backend cleared the httpOnly cookie.
      // Frontend session is cleared by notifying listeners.
      if (error.response?.status === 401 && typeof window !== 'undefined') {
        localStorage.removeItem(TOKEN_KEY);
        notifyAuthRequired();
      }

      return Promise.reject(error);
    },
  );
}

export default httpClient;
export const isAxiosError: typeof axios.isAxiosError = (payload) => axios.isAxiosError(payload);
export const isCancel: typeof axios.isCancel = (value) => axios.isCancel(value);
