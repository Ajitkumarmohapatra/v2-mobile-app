import { useCallback, useEffect, useState } from 'react';

import {
  resolveReferrerQueryOptions,
  useResolveReferrer,
} from '@/api/queries/rewards/useResolveReferrer';
import {
  canonicalReferralCode,
  isReferralCodeLookupReady,
} from '@/api/services/rewards';
import { logApiError } from '@/lib/observability';
import { useQueryClient } from '@tanstack/react-query';

const FLOW = 'signup_mobile_verify';
const DEBOUNCE_MS = 400;

export type ReferralResolveStatus =
  'idle' | 'debouncing' | 'resolving' | 'valid' | 'invalid' | 'unavailable';

export interface ReferralResolution {
  code: string;
  valid: boolean;
  referrerName: string | null;
  unavailable: boolean;
}

export interface UseReferralResolve {
  status: ReferralResolveStatus;
  canonicalCode: string;
  referrerName: string | null;
  valid: boolean;
  resolving: boolean;
  invalidCode: boolean;
  /** Lookup failed (offline, timeout, 429, 5xx) — verdict unknown, not invalid. */
  unavailable: boolean;
  resolveNow: () => Promise<ReferralResolution>;
  /** Re-run the lookup for the current code after a failure. */
  retry: () => void;
}

const emptyResolution = (code: string): ReferralResolution => ({
  code,
  valid: false,
  referrerName: null,
  unavailable: false,
});

function logResolveFailure(error: unknown) {
  logApiError(error, {
    api: 'referrals/referrer',
    flow: FLOW,
    screen: 'mobile',
    action: 'resolve_referrer',
    safePayload: { optional: true },
  });
}

export function useReferralResolve(
  referralCode: string | null | undefined,
): UseReferralResolve {
  const canonical = canonicalReferralCode(referralCode);
  // Codes below the minimum length never reach the API.
  const lookupCode = isReferralCodeLookupReady(canonical) ? canonical : '';
  const [debounced, setDebounced] = useState('');
  const queryClient = useQueryClient();

  useEffect(() => {
    if (lookupCode === debounced) return;
    const timer = setTimeout(() => setDebounced(lookupCode), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [lookupCode, debounced]);

  const query = useResolveReferrer(debounced);

  useEffect(() => {
    if (query.error) logResolveFailure(query.error);
  }, [query.error]);

  const settled = lookupCode.length > 0 && lookupCode === debounced;
  const fetched = settled && !query.isPending && !query.isFetching;
  const data = fetched ? query.data : undefined;

  let status: ReferralResolveStatus = 'idle';
  if (lookupCode.length === 0) status = 'idle';
  else if (!settled) status = 'debouncing';
  else if (!fetched) status = 'resolving';
  else if (query.isError) status = 'unavailable';
  else if (data?.valid) status = 'valid';
  else if (data) status = 'invalid';
  else status = 'resolving';

  const resolveNow = useCallback(async (): Promise<ReferralResolution> => {
    const code = canonicalReferralCode(referralCode);
    if (!isReferralCodeLookupReady(code)) return emptyResolution(code);

    try {
      const result = await queryClient.fetchQuery(
        resolveReferrerQueryOptions(code),
      );
      return {
        code,
        valid: result.valid,
        referrerName: result.referrerName,
        unavailable: false,
      };
    } catch (error) {
      logResolveFailure(error);
      return { ...emptyResolution(code), unavailable: true };
    }
  }, [queryClient, referralCode]);

  const { refetch } = query;
  const retry = useCallback(() => {
    // Pull the debounce forward so a retry mid-typing targets what is on screen.
    setDebounced(lookupCode);
    if (lookupCode.length > 0) void refetch();
  }, [lookupCode, refetch]);

  return {
    status,
    canonicalCode: canonical,
    referrerName: status === 'valid' ? (data?.referrerName ?? null) : null,
    valid: status === 'valid',
    resolving: status === 'debouncing' || status === 'resolving',
    invalidCode: status === 'invalid',
    unavailable: status === 'unavailable',
    resolveNow,
    retry,
  };
}
