import {
  canonicalIsin,
  isValidIsin,
} from '@/api/services/wealth/fund-details.normalizer';
import { getFundInDepthApi } from '@/api/services/wealth/fund-details.service';
import type { FundInDepthDetails } from '@/api/types/wealth';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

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

/**
 * Fact sheets for several funds at once, keyed exactly like the single query so
 * both share one cache entry per fund.
 *
 * The amount screen needs these for every fund it lists: the projection, the
 * comparison bar and the fund cards are all per-fund figures, and fetching them
 * only when the details screen opens is what left the amount screen showing one
 * hardcoded return for every fund. A 404 (fund with no curated sheet) is a
 * verdict, not a failure — those funds are simply absent from the map, and the
 * callers fall back to the house assumption.
 */
export function useFundInDepthList(
  isins: readonly (string | null | undefined)[],
): Record<string, FundInDepthDetails> {
  const codes = useMemo(
    () =>
      Array.from(
        new Set(isins.map((isin) => canonicalIsin(isin)).filter(isValidIsin)),
      ).sort(),
    [isins],
  );

  const results = useQueries({
    queries: codes.map((code) => ({
      queryKey: WEALTH_QUERY_KEYS.fundDetails(code),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        getFundInDepthApi(code, { signal }),
      staleTime: FUND_DETAILS_STALE_MS,
    })),
  });

  // Identity of `results` changes every render; key the memo on what actually
  // arrived instead, so consumers do not recompute projections on every tick.
  const readyKey = results.map((result) => result.data?.isin ?? '').join('|');

  return useMemo(() => {
    const map: Record<string, FundInDepthDetails> = {};
    results.forEach((result) => {
      if (result.data) map[result.data.isin.toUpperCase()] = result.data;
    });
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readyKey]);
}
