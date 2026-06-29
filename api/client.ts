import axios, { type AxiosInstance } from 'axios';
import { getRuntimeConfig } from '@/config/env';
import { useAuthStore } from '@/store/useAuthStore';
import { buildRuntimeHeaders } from '@/api/client-runtime-headers';
import { normalizeApiError } from '@/api/errors';

/**
 * Shared axios instance.
 *
 * - Request interceptor injects runtime headers + bearer token from the auth
 *   store.
 * - Response interceptor normalizes every failure into an `ApiError`.
 *
 * Build per-domain service functions and TanStack Query hooks on top of this —
 * never call axios directly from feature code.
 */
export const apiClient: AxiosInstance = axios.create({
  baseURL: getRuntimeConfig().apiBaseUrl,
  timeout: 30_000,
});

apiClient.interceptors.request.use((config) => {
  const headers = buildRuntimeHeaders();
  for (const [key, value] of Object.entries(headers)) {
    config.headers.set(key, value);
  }

  const token = useAuthStore.getState().token;
  if (token) config.headers.set('Authorization', `Bearer ${token}`);

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(normalizeApiError(error)),
);
