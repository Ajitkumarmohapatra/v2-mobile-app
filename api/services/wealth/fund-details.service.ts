/**
 * In-depth single-fund details — `GET /api/v1/wealth/funds/:isin/details`.
 *
 * Authenticated (bearer, via `wealthGet`'s default). The backend looks the ISIN
 * up exactly, so the canonical uppercase form is what goes in the path and in
 * the cache key. A 404 covers missing, inactive and fact-sheet-less funds
 * alike — the client cannot tell them apart.
 */
import type { CustomAxiosRequestConfig } from '@/api/client';
import { ApiError } from '@/api/errors';
import type { FundInDepthDetails } from '@/api/types/wealth';
import {
  canonicalIsin,
  isValidIsin,
  normalizeFundInDepth,
} from './fund-details.normalizer';
import {
  getGrowFixture,
  growFixtureFundInDepth,
  growFixtureResponse,
} from './grow-dashboard.fixture';
import { wealthGet, wealthPath } from './wealth-http';

export function getFundInDepthApi(
  isin: string,
  config?: CustomAxiosRequestConfig,
): Promise<FundInDepthDetails> {
  const code = canonicalIsin(isin);

  if (!isValidIsin(code)) {
    return Promise.reject(
      new ApiError('Invalid ISIN.', undefined, undefined, 'INVALID_ISIN'),
    );
  }

  if (getGrowFixture()) {
    const body = growFixtureFundInDepth(code);
    if (!body) {
      return Promise.reject(
        new ApiError('Fund not found', 404, undefined, 'NOT_FOUND'),
      );
    }
    return growFixtureResponse(body, config?.signal).then((raw) =>
      normalizeFundInDepth(raw, code),
    );
  }
  return wealthGet<unknown>(
    wealthPath(`/funds/${encodeURIComponent(code)}/details`),
    config,
  ).then((body) => normalizeFundInDepth(body, code));
}
