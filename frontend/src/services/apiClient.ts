import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type { AuthResponse } from '../types/api';
import { reportFrontendTelemetry } from './telemetry';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let sessionExpiredListener: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function onSessionExpired(listener: (() => void) | null): void {
  sessionExpiredListener = listener;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

const SKIP_REFRESH_PATHS = [
  '/auth/login/',
  '/auth/register/',
  '/auth/refresh/',
  '/auth/logout/',
  '/auth/password-reset/',
  '/auth/password-reset/confirm/',
];

export async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = axios
      .post<AuthResponse>(`${API_BASE_URL}/auth/refresh/`, {}, { withCredentials: true, timeout: 10000 })
      .then((res) => {
        const token = res.data.access_token || null;
        inMemoryAccessToken = token;
        return token;
      })
      .catch(() => {
        inMemoryAccessToken = null;
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

apiClient.interceptors.request.use((config) => {
  if (inMemoryAccessToken && config.headers) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalConfig = error.config as RetryableConfig | undefined;
    const status = error.response?.status;
    const url = originalConfig?.url || '';

    const shouldSkipRefresh = SKIP_REFRESH_PATHS.some((path) => url.includes(path));

    if (status === 401 && originalConfig && !originalConfig._retry && !shouldSkipRefresh) {
      originalConfig._retry = true;
      const hadToken = Boolean(inMemoryAccessToken);
      const newToken = await refreshAccessToken();
      if (newToken) {
        if (originalConfig.headers) {
          originalConfig.headers.Authorization = `Bearer ${newToken}`;
        }
        return apiClient(originalConfig);
      }
      if (hadToken && sessionExpiredListener) {
        sessionExpiredListener();
      }
    }

    if (
      status &&
      status >= 400 &&
      !url.includes('/telemetry/frontend/') &&
      !(status === 401 && url.includes('/auth/refresh/'))
    ) {
      reportFrontendTelemetry({
        kind: 'api_error',
        route: url,
        status_code: status,
      });
    }

    return Promise.reject(error);
  },
);

export function extractApiErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      | {
          error?: { message?: string; details?: Record<string, unknown> };
          detail?: string;
          [key: string]: unknown;
        }
      | undefined;

    if (data?.error?.message) {
      return data.error.message;
    }
    if (typeof data?.detail === 'string') {
      return data.detail;
    }
    if (data && typeof data === 'object') {
      for (const value of Object.values(data)) {
        if (Array.isArray(value) && value.length > 0) {
          return String(value[0]);
        }
        if (typeof value === 'string' && value.trim()) {
          return value;
        }
      }
    }
    if (err.code === 'ECONNABORTED') {
      return 'Request timed out. Please check your connection and try again.';
    }
  } else if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export function extractFieldErrors(err: unknown): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  if (!axios.isAxiosError(err)) return fieldErrors;
  const data = err.response?.data as
    | { error?: { details?: Record<string, unknown> }; [key: string]: unknown }
    | undefined;
  const details = data?.error?.details ?? data;
  if (!details || typeof details !== 'object') return fieldErrors;

  for (const [key, val] of Object.entries(details)) {
    if (key === 'error' || key === 'detail') continue;
    if (Array.isArray(val) && val.length > 0) {
      fieldErrors[key] = String(val[0]);
    } else if (typeof val === 'string') {
      fieldErrors[key] = val;
    }
  }
  return fieldErrors;
}
