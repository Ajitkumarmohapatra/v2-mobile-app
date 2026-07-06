import type {
  PortfolioSummaryResponse,
  WealthHoldingsResponse,
} from '@/api/types/wealth';

import {
  normalizePortfolioSummaryResponse,
  normalizeWealthHoldingsResponse,
} from './normalizers';
import { wealthGet, wealthPath } from './wealth-http';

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
