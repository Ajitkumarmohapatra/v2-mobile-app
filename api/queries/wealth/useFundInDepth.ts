import {
  canonicalIsin,
  isValidIsin,
} from '@/api/services/wealth/fund-details.normalizer';
import { getFundInDepthApi } from '@/api/services/wealth/fund-details.service';
import { useQuery } from '@tanstack/react-query';

import { WEALTH_QUERY_KEYS } from './useWealthQueries';

const FUND_DETAILS_STALE_MS = 5 * 60 * 1000;

/**
 * In-depth details for one fund, keyed by canonical ISIN.
 *
 * Retry policy is the shared one from the query client — 401/404/429 are
 * verdicts, not transient failures, and must not be repeated. The abort signal
 * is passed through so a fund switched mid-flight stops its own request.
 */
export const useFundInDepth = (isin: string | null | undefined) => {
  const code = canonicalIsin(isin);
  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.fundDetails(code),
    queryFn: ({ signal }) => getFundInDepthApi(code, { signal }),
    enabled: isValidIsin(code),
    staleTime: FUND_DETAILS_STALE_MS,
  });
};
