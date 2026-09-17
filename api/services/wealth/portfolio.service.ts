import type { CustomAxiosRequestConfig } from '@/api/client';
import type {
  PortfolioAllocationResponse,
  PortfolioSummaryResponse,
  WealthHoldingsResponse,
} from '@/api/types/wealth';
import {
  getGrowFixture,
  growFixtureHoldings,
  growFixtureResponse,
} from './grow-dashboard.fixture';
import {
  normalizePortfolioSummaryResponse,
  normalizeWealthHoldingsResponse,
} from './normalizers';
import { getPortfolioAllocationMock } from './portfolio-allocation.mock';
import { wealthGet, wealthPath } from './wealth-http';

export function getPortfolioSummaryApi(
  config?: CustomAxiosRequestConfig,
): Promise<PortfolioSummaryResponse> {
  const fixture = getGrowFixture();
  const response = fixture
    ? growFixtureResponse(fixture.summary, config?.signal)
    : wealthGet<unknown>(wealthPath('/portfolio/summary'), config);
  return response.then(normalizePortfolioSummaryResponse);
}

export function getHoldingsApi(
  config?: CustomAxiosRequestConfig,
): Promise<WealthHoldingsResponse> {
  const fixture = getGrowFixture();
  const response = fixture
    ? growFixtureResponse(growFixtureHoldings(fixture), config?.signal)
    : wealthGet<unknown>(wealthPath('/holdings'), config);
  return response.then(normalizeWealthHoldingsResponse);
}

export function getPortfolioAllocationApi(
  signal?: AbortSignal,
): Promise<PortfolioAllocationResponse> {
  return getPortfolioAllocationMock(signal);
}
