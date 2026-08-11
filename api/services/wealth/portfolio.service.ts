import type { CustomAxiosRequestConfig } from '@/api/client';
import type {
  PortfolioAllocationResponse,
  PortfolioSummaryResponse,
  WealthHoldingsResponse,
} from '@/api/types/wealth';
import {
  normalizePortfolioSummaryResponse,
  normalizeWealthHoldingsResponse,
} from './normalizers';
import { getPortfolioAllocationMock } from './portfolio-allocation.mock';
import { wealthGet, wealthPath } from './wealth-http';

export function getPortfolioSummaryApi(
  config?: CustomAxiosRequestConfig,
): Promise<PortfolioSummaryResponse> {
  return wealthGet<unknown>(wealthPath('/portfolio/summary'), config).then(
    normalizePortfolioSummaryResponse,
  );
}

export function getHoldingsApi(
  config?: CustomAxiosRequestConfig,
): Promise<WealthHoldingsResponse> {
  return wealthGet<unknown>(wealthPath('/holdings'), config).then(
    normalizeWealthHoldingsResponse,
  );
}

export function getPortfolioAllocationApi(
  signal?: AbortSignal,
): Promise<PortfolioAllocationResponse> {
  return getPortfolioAllocationMock(signal);
}
