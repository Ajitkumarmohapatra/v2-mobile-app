import {
  ApiError,
  AuthError,
  RateLimitError,
  TimeoutError,
} from '@/api/errors';
import { useFundInDepth } from '@/api/queries/wealth/useFundInDepth';
import {
  useFundsQuery,
  useWealthFundQuery,
} from '@/api/queries/wealth/useWealthQueries';
import {
  canonicalIsin,
  isValidIsin,
} from '@/api/services/wealth/fund-details.normalizer';
import type { FundInDepthDetails } from '@/api/types/wealth';
import type { FundDetailsTab } from '@/components/app/wealth/sip/invest/fund-details/fund-details-tabs';
import { getErrorCode } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import {
  allocationSlicesFromFactSheet,
  toAllocationSlices,
  type AllocationSlice,
} from '@/lib/wealth/fund-allocation';
import { findFundByIsin } from '@/lib/wealth/fund-display-name';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

const FLOW = 'sip_fund_details';

/**
 * What the screen renders. Every failure mode the backend can produce gets its
 * own state, because "check your connection" is wrong advice for a 404 on a
 * delisted fund or a 401 on an expired session.
 */
export type FundDetailsState =
  /** No usable ISIN in the route — nothing was requested. */
  | { kind: 'invalid' }
  | { kind: 'loading' }
  | { kind: 'ready'; data: FundInDepthDetails }
  /** 404 — missing, inactive, or no curated fact sheet. Indistinguishable. */
  | { kind: 'not-found' }
  | { kind: 'unauthorized' }
  | { kind: 'offline' }
  | { kind: 'timeout' }
  | { kind: 'rate-limited'; cause: unknown }
  /** 200 whose body cannot produce a renderable fund. */
  | { kind: 'contract-error' }
  | { kind: 'error' };

export interface UseFundDetailsFlow {
  state: FundDetailsState;
  /**
   * The fund's asset split, from whichever endpoint actually published one.
   *
   * The curated fact sheet often omits `allocation` entirely, while
   * `GET /wealth/funds` carries the real split for the same fund — so reading
   * only the fact sheet showed "Asset allocation unavailable" for funds that
   * do publish one.
   */
  allocation: AllocationSlice[];
  /** Canonical ISIN the screen is showing, or null when the route is unusable. */
  isin: string | null;
  fundAlias: string;
  /** True while a manual retry is in flight. */
  refreshing: boolean;
  refetch: () => Promise<void>;
  activeTab: FundDetailsTab;
  setActiveTab: (tab: FundDetailsTab) => void;
}

function classify(error: unknown): FundDetailsState {
  if (getErrorCode(error) === 'FUND_DETAILS_CONTRACT_INVALID') {
    return { kind: 'contract-error' };
  }
  if (error instanceof AuthError) return { kind: 'unauthorized' };
  if (error instanceof RateLimitError) {
    return { kind: 'rate-limited', cause: error };
  }
  if (error instanceof TimeoutError) return { kind: 'timeout' };
  if (getErrorCode(error) === 'NETWORK_UNAVAILABLE') return { kind: 'offline' };
  if (error instanceof ApiError) {
    if (error.status === 401) return { kind: 'unauthorized' };
    if (error.status === 404 || getErrorCode(error) === 'FUND_NOT_FOUND') {
      return { kind: 'not-found' };
    }
    if (error.status === 429) return { kind: 'rate-limited', cause: error };
  }
  return { kind: 'error' };
}

/**
 * Fund-details step. The route ISIN is the single source of truth: a screen
 * opened for one fund never silently resolves to another, and no request is
 * made until the ISIN is a well-formed one.
 */
export function useFundDetailsFlow(): UseFundDetailsFlow {
  const params = useLocalSearchParams<{ isin?: string | string[] }>();
  const [activeTab, setActiveTab] = useState<FundDetailsTab>('overview');

  // Expo can hand back a repeated param as an array; take the first entry.
  const rawIsin = Array.isArray(params.isin) ? params.isin[0] : params.isin;
  const isin = canonicalIsin(rawIsin);
  const validIsin = isValidIsin(isin) ? isin : null;

  const query = useFundInDepth(validIsin);
  // The funds list is the only place a multi-asset split (equity / FD / gold)
  // is published. Cached and shared with every other screen that lists funds,
  // so this is not an extra round trip in practice.
  const listFundQuery = useWealthFundQuery(validIsin, {
    enabled: Boolean(validIsin),
  });

  const fundsQuery = useFundsQuery({ enabled: Boolean(validIsin) });
  const fundAlias =
    findFundByIsin(fundsQuery.data, validIsin)?.alias?.trim() ?? '';

  // A different fund is a different screen — start it on Overview.
  const lastIsin = useRef(validIsin);
  useEffect(() => {
    if (lastIsin.current === validIsin) return;
    lastIsin.current = validIsin;
    setActiveTab('overview');
  }, [validIsin]);

  const { error, isError } = query;
  useEffect(() => {
    if (!isError || !error) return;
    logApiError(error, {
      api: 'wealth/funds/:isin/details',
      flow: FLOW,
      screen: 'fund_details',
      action: 'fetch_fund_details',
      safePayload: { has_isin: true },
    });
  }, [isError, error]);

  const { refetch: refetchQuery } = query;
  const refetch = useCallback(async () => {
    if (!validIsin) return;
    await refetchQuery();
  }, [refetchQuery, validIsin]);

  let state: FundDetailsState;
  if (!validIsin) state = { kind: 'invalid' };
  else if (query.data) state = { kind: 'ready', data: query.data };
  else if (query.isError) state = classify(query.error);
  else state = { kind: 'loading' };

  // The fund's own list entry wins: it carries every bucket the fund actually
  // holds, where the fact sheet only ever models equity vs debt.
  const listAllocation = toAllocationSlices(listFundQuery.data?.allocation);
  const allocation = listAllocation.length
    ? listAllocation
    : allocationSlicesFromFactSheet(query.data?.allocation);

  return {
    state,
    allocation,
    isin: validIsin,
    fundAlias,
    refreshing: query.isFetching && !query.isLoading,
    refetch,
    activeTab,
    setActiveTab,
  };
}
