import { apiRequest, type CustomAxiosRequestConfig } from '@/api/client';

export const MF_PORTFOLIO_API_BASE = '/api/v1/portfolio';
export const MF_PORTFOLIO_PLEDGE_BASE = `${MF_PORTFOLIO_API_BASE}/pledge`;
export const LAMF_ELIGIBILITY_BASE = '/api/v1/lamf/eligibility';
export const LAMF_SERVICEABILITY_BASE = '/api/v1/lamf/serviceability';

export function mfPortfolioGet<T>(
  path: string,
  config?: CustomAxiosRequestConfig,
): Promise<T> {
  return apiRequest<T>(path, 'GET', undefined, config);
}

export function mfPortfolioPost<T, TPayload = undefined>(
  path: string,
  payload?: TPayload,
  config?: CustomAxiosRequestConfig,
): Promise<T> {
  return apiRequest<T, TPayload>(path, 'POST', payload, config);
}
