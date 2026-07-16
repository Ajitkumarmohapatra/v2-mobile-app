/**
 * In-depth single-fund details service.
 *
 * ⚠️ MOCKED — no backend endpoint exists (see fund-details.mock.ts and
 * api/mocks/wealth-fund-details.get.md). The real `wealthGet` call is written
 * for the proposed contract and gated behind USE_MOCK.
 */
import type { FundInDepthDetails } from '@/api/types/wealth';

import { getFundInDepthMock } from './fund-details.mock';
import { wealthGet, wealthPath } from './wealth-http';

/** Flip to false once the backend ships an in-depth fund-details endpoint. */
const USE_MOCK = true;

export function getFundInDepthApi(isin: string): Promise<FundInDepthDetails> {
  if (USE_MOCK) return getFundInDepthMock(isin);
  return wealthGet<FundInDepthDetails>(
    wealthPath(`/funds/${encodeURIComponent(isin)}/details`),
  );
}
