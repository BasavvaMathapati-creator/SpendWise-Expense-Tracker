import axios, { AxiosError } from 'axios';

let onUnauthorizedCallback: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorizedCallback = handler;
}

const baseURL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '') || '/api';

export const api = axios.create({
  baseURL,
  // Always send HttpOnly session cookies (works both same-origin and cross-origin with CORS).
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    // Custom header enforced by backend CSRF protection on state-changing requests.
    'X-Requested-With': 'XMLHttpRequest',
  },
  timeout: 15000,
});

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ error?: string }>) => {
    const reqUrl = error.config?.url || '';
    const isAuthFlow =
      reqUrl.includes('/auth/login') ||
      reqUrl.includes('/auth/register') ||
      reqUrl.includes('/auth/me') ||
      reqUrl.includes('/auth/logout');

    if (error.response?.status === 401 && !isAuthFlow) {
      if (onUnauthorizedCallback) {
        onUnauthorizedCallback();
      }
    }
    return Promise.reject(error);
  }
);

export function extractApiError(
  error: unknown,
  fallback = 'Something went wrong. Please try again.'
): string {
  if (axios.isAxiosError(error)) {
    const serverMsg = (error.response?.data as { error?: string } | undefined)?.error;
    if (serverMsg && typeof serverMsg === 'string') {
      return serverMsg;
    }
    if (error.code === 'ECONNABORTED') {
      return 'Request timed out. Please try again.';
    }
    if (!error.response) {
      return 'Unable to reach the server. Check your connection and try again.';
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
