/**
 * MOCK for the home asset-class allocation donut.
 *
 * ⚠️ No backend endpoint. `/portfolio/summary` returns only totals and
 * `/holdings` is per-fund (isin, schemeName, amounts) with no asset class, so
 * the Stocks / FD / Gold split shown on home has no source.
 * See api/mocks/wealth-portfolio-allocation.get.md.
 */
import type { PortfolioAllocationResponse } from '@/api/types/wealth';

const NETWORK_DELAY_MS = 350;

/** Mirrors the design's four asset classes; percentages must sum to 100. */
const MOCK_ALLOCATION: PortfolioAllocationResponse = {
  allocation: [
    { label: 'Stocks', percent: 36 },
    { label: 'FD', percent: 29 },
    { label: 'Gold', percent: 25 },
    { label: 'Others', percent: 10 },
  ],
  typesCount: 4,
};

export function getPortfolioAllocationMock(
  signal?: AbortSignal,
): Promise<PortfolioAllocationResponse> {
  return new Promise((resolve, reject) => {
    const rejectAborted = () => {
      clearTimeout(timer);
      const error = new Error('Request canceled');
      error.name = 'AbortError';
      reject(error);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', rejectAborted);
      resolve(MOCK_ALLOCATION);
    }, NETWORK_DELAY_MS);
    if (signal?.aborted) {
      rejectAborted();
      return;
    }
    signal?.addEventListener('abort', rejectAborted, { once: true });
  });
}
