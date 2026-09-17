import type { CustomAxiosRequestConfig } from '@/api/client';
import type { FundDetailsResponse } from '@/api/types/wealth';
import {
  getGrowFixture,
  growFixtureFunds,
  growFixtureResponse,
} from './grow-dashboard.fixture';
import { normalizeFundDetailsResponse } from './normalizers';
import { wealthGet, wealthPath } from './wealth-http';

function asRecord(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
}

/**
 * `GET /api/v1/wealth/funds` — returns the configured fund list (no ISIN query param).
 */
export async function getFundsApi(
  options?: {
    forceSync?: boolean;
  },
  config?: CustomAxiosRequestConfig,
): Promise<FundDetailsResponse[]> {
  const search = new URLSearchParams();
  if (options?.forceSync) search.set('forceSync', 'true');
  const q = search.toString();
  const suffix = q ? `?${q}` : '';
  const response = getGrowFixture()
    ? await growFixtureResponse(growFixtureFunds(), config?.signal)
    : await wealthGet<unknown>(wealthPath(`/funds${suffix}`), config);
  if (!Array.isArray(response)) return [];
  return response.map((item) => normalizeFundDetailsResponse(asRecord(item)));
}

/**
 * Pick one row from the funds list. Optional `isin` only when routing passes it
 * (e.g. deep link); otherwise first active fund, else first row.
 */
export function pickFundFromList(
  funds: FundDetailsResponse[],
  isin?: string | null,
): FundDetailsResponse | undefined {
  if (!funds.length) return undefined;
  const t = isin?.trim();
  if (t) {
    const hit = funds.find((f) => f.isin.toUpperCase() === t.toUpperCase());
    if (hit) return hit;
  }
  return funds.find((f) => f.isActive) ?? funds[0];
}

/**
 * Value for `fundId` on `POST /api/v1/wealth/investment-order` — the product id from
 * {@link FundDetailsResponse.fundId} (e.g. `FND10000001`). ISIN is only a fallback for
 * legacy responses without `fundId`.
 */
export function fundIdForInvestmentOrderUpsert(
  fund: FundDetailsResponse,
): string {
  const fid = fund.fundId.trim();
  if (fid) return fid;
  return fund.isin.trim();
}
