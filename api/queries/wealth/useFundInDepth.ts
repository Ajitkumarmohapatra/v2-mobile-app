import { applyFundInDepth } from '@/api/queries/wealth/wealth-cache';
import { WEALTH_QUERY_KEYS } from '@/api/queries/wealth/wealth-query-keys';
import {
  canonicalIsin,
  isValidIsin,
} from '@/api/services/wealth/fund-details.normalizer';
import { getFundInDepthApi } from '@/api/services/wealth/fund-details.service';
import type { FundInDepthDetails } from '@/api/types/wealth';
import {
  useQueries,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useMemo } from 'react';

const FUND_DETAILS_STALE_MS = 5 * 60 * 1000;

/**
 * The one definition of `WEALTH_QUERY_KEYS.fundDetails(isin)`.
 *
 * The single-fund hook and the list hook below key the same cache entry, and
 * React Query keeps whichever `queryFn` started the fetch — so two definitions
 * meant the fact sheet reached the seam only when the details screen, rather
 * than the amount screen, happened to trigger the read.
 */
function fundInDepthQueryOptions(queryClient: QueryClient, code: string) {
  return {
    queryKey: WEALTH_QUERY_KEYS.fundDetails(code),
    queryFn: async ({ signal }: { signal: AbortSignal }) =>
      applyFundInDepth(
        queryClient,
        code,
        await getFundInDepthApi(code, { signal }),
      ),
    staleTime: FUND_DETAILS_STALE_MS,
  };
}

/**
 * In-depth details for one fund, keyed by canonical ISIN.
 *
 * Retry policy is the shared one from the query client — 401/404/429 are
 * verdicts, not transient failures, and must not be repeated. The abort signal
 * is passed through so a fund switched mid-flight stops its own request.
 */
export const useFundInDepth = (isin: string | null | undefined) => {
  const queryClient = useQueryClient();
  const code = canonicalIsin(isin);
  return useQuery({
    ...fundInDepthQueryOptions(queryClient, code),
    enabled: isValidIsin(code),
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
  const queryClient = useQueryClient();
  const codes = useMemo(
    () =>
      Array.from(
        new Set(isins.map((isin) => canonicalIsin(isin)).filter(isValidIsin)),
      ).sort(),
    [isins],
  );

  const results = useQueries({
    queries: codes.map((code) => fundInDepthQueryOptions(queryClient, code)),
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
