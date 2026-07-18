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

/** Asset-class allocation has no backend endpoint yet — see api/mocks/. */
const USE_MOCK_ALLOCATION = true;

export function getPortfolioSummaryApi(): Promise<PortfolioSummaryResponse> {
  return wealthGet<unknown>(wealthPath('/portfolio/summary')).then(
    normalizePortfolioSummaryResponse,
  );
}

export function getHoldingsApi(): Promise<WealthHoldingsResponse> {
  return wealthGet<unknown>(wealthPath('/holdings')).then(
    normalizeWealthHoldingsResponse,
  );
}

/**
 * Asset-class allocation for the home donut.
 * ⚠️ MOCKED — no backend endpoint (see portfolio-allocation.mock.ts).
 */
export function getPortfolioAllocationApi(): Promise<PortfolioAllocationResponse> {
  if (USE_MOCK_ALLOCATION) return getPortfolioAllocationMock();
  return wealthGet<PortfolioAllocationResponse>(
    wealthPath('/portfolio/allocation'),
  );
}
