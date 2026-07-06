import { apiRequest, type CustomAxiosRequestConfig } from '@/api/client';

export const WEALTH_API_BASE = '/api/v1/wealth';
export const INVESTMENT_ORDER_BASE = `${WEALTH_API_BASE}/investment-order`;

export function wealthPath(path: string): string {
  return `${WEALTH_API_BASE}${path}`;
}

export function investmentOrderPath(path = ''): string {
  return `${INVESTMENT_ORDER_BASE}${path}`;
}

export function wealthGet<T>(
  path: string,
  config?: CustomAxiosRequestConfig,
): Promise<T> {
  return apiRequest<T>(path, 'GET', undefined, config);
}

export function wealthPost<T, TPayload = undefined>(
  path: string,
  payload?: TPayload,
  config?: CustomAxiosRequestConfig,
): Promise<T> {
  return apiRequest<T, TPayload>(path, 'POST', payload, config);
}

export function wealthPostForm<T>(
  path: string,
  payload: FormData,
  config?: CustomAxiosRequestConfig,
): Promise<T> {
  return apiRequest<T, FormData>(path, 'POST', payload, {
    ...config,
  });
}
