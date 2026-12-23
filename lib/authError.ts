import { isAxiosError } from '@/lib/httpClient';

export type AuthErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'SERVER_ERROR'
  | 'UNKNOWN';

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly code: AuthErrorCode,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

/** Accepts axios errors as well as axios-shaped objects (e.g. from serialized fixtures). */
function asAxiosLike(
  error: unknown,
): { response?: { status?: number; data?: { message?: string } }; code?: string; message?: string } | null {
  if (isAxiosError(error)) return error;
  if (typeof error !== 'object' || error === null) return null;
  const candidate = error as { response?: unknown; code?: unknown };
  return candidate.response !== undefined || typeof candidate.code === 'string'
    ? (error as never)
    : null;
}

export function normalizeAuthError(error: unknown): AuthError {
  if (error instanceof AuthError) return error;
  const axiosLike = asAxiosLike(error);
  if (axiosLike) {
    const status = axiosLike.response?.status;
    const data = axiosLike.response?.data;
    if (status === 401 || status === 403) {
      return new AuthError(data?.message ?? 'Invalid email or password', 'INVALID_CREDENTIALS', status);
    }
    if (axiosLike.code === 'ECONNABORTED' || axiosLike.code === 'ETIMEDOUT') {
      return new AuthError(axiosLike.message || 'Request timed out', 'TIMEOUT');
    }
    if (!axiosLike.response) {
      return new AuthError('Unable to reach the server. Check your connection.', 'NETWORK_ERROR');
    }
    return new AuthError(data?.message ?? 'The server could not complete login.', 'SERVER_ERROR', status);
  }
  return new AuthError(error instanceof Error ? error.message : 'Login failed', 'UNKNOWN');
}
