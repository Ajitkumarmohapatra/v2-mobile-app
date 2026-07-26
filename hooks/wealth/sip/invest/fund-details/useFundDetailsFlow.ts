import { useCallback, useEffect, useRef, useState } from 'react';

import { useLocalSearchParams } from 'expo-router';

import {
  ApiError,
  AuthError,
  RateLimitError,
  TimeoutError,
} from '@/api/errors';
import { useFundInDepth } from '@/api/queries/wealth/useFundInDepth';
import {
  canonicalIsin,
  isValidIsin,
} from '@/api/services/wealth/fund-details.normalizer';
import type { FundInDepthDetails } from '@/api/types/wealth';
import type { FundDetailsTab } from '@/components/app/wealth/sip/invest/fund-details/fund-details-tabs';
import { getErrorCode } from '@/lib/errors';
import { logApiError } from '@/lib/observability';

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
  | { kind: 'rate-limited' }
  /** 200 whose body cannot produce a renderable fund. */
  | { kind: 'contract-error' }
  | { kind: 'error' };

export interface UseFundDetailsFlow {
  state: FundDetailsState;
  /** Canonical ISIN the screen is showing, or null when the route is unusable. */
  isin: string | null;
  /** True while a manual retry is in flight. */
  refreshing: boolean;
  refetch: () => void;
  activeTab: FundDetailsTab;
  setActiveTab: (tab: FundDetailsTab) => void;
}

function classify(error: unknown): FundDetailsState {
  if (getErrorCode(error) === 'FUND_DETAILS_CONTRACT_INVALID') {
    return { kind: 'contract-error' };
  }
  if (error instanceof AuthError) return { kind: 'unauthorized' };
  if (error instanceof RateLimitError) return { kind: 'rate-limited' };
  if (error instanceof TimeoutError) return { kind: 'timeout' };
  if (getErrorCode(error) === 'NETWORK_UNAVAILABLE') return { kind: 'offline' };
  if (error instanceof ApiError) {
    if (error.status === 401) return { kind: 'unauthorized' };
    if (error.status === 404 || getErrorCode(error) === 'FUND_NOT_FOUND') {
      return { kind: 'not-found' };
    }
    if (error.status === 429) return { kind: 'rate-limited' };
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
  const refetch = useCallback(() => {
    if (!validIsin) return;
    void refetchQuery();
  }, [refetchQuery, validIsin]);

  let state: FundDetailsState;
  if (!validIsin) state = { kind: 'invalid' };
  else if (query.data) state = { kind: 'ready', data: query.data };
  else if (query.isError) state = classify(query.error);
  else state = { kind: 'loading' };

  return {
    state,
    isin: validIsin,
    refreshing: query.isFetching && !query.isLoading,
    refetch,
    activeTab,
    setActiveTab,
  };
}
