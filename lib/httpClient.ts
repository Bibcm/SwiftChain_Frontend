import axios, {
  type AxiosError,
  type AxiosInstance,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { normalizeApiPath, track } from '@/lib/analytics';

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
 */
const httpClient: AxiosInstance = axios.create?.({
  baseURL: env.apiUrl,
  headers: { 'Content-Type': 'application/json' },
}) || axios;

httpClient.defaults.headers.common['Content-Type'] = 'application/json';

// Jest's automatic Axios mock does not provide interceptor managers. Guarding
// their registration keeps services easy to unit test while production always
// receives the complete pipeline.
if (httpClient.interceptors?.request && httpClient.interceptors?.response) {
  httpClient.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      if (typeof window !== 'undefined') {
        const token = localStorage.getItem('authToken');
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

      if (error.response?.status === 401 && typeof window !== 'undefined') {
        localStorage.removeItem('authToken');
        notifyAuthRequired();
      }

      return Promise.reject(error);
    },
  );
}

export default httpClient;
export const isAxiosError: typeof axios.isAxiosError = (payload) => axios.isAxiosError(payload);
export const isCancel: typeof axios.isCancel = (value) => axios.isCancel(value);
