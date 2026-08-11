import { ApiError, TimeoutError } from '@/api/errors';
import {
  canonicalReferralCode,
  resolveReferrerApi,
} from '@/api/services/rewards';
import type { ResolveReferrerResponse } from '@/api/types/rewards.types';
import { useQuery } from '@tanstack/react-query';

const REFERRER_STALE_MS = 30 * 1000;

export const referrerQueryKey = (referralCode: string) =>
  ['referrals', 'referrer', canonicalReferralCode(referralCode)] as const;

function shouldRetryReferrer(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) return false;
  if (error instanceof TimeoutError) return true;
  return (
    error instanceof ApiError &&
    typeof error.status === 'number' &&
    error.status >= 500
  );
}

export function resolveReferrerQueryOptions(
  referralCode: string | null | undefined,
) {
  const code = canonicalReferralCode(referralCode);
  return {
    queryKey: referrerQueryKey(code),
    queryFn: ({
      signal,
    }: {
      signal: AbortSignal;
    }): Promise<ResolveReferrerResponse> => resolveReferrerApi(code, signal),
    staleTime: REFERRER_STALE_MS,
    retry: shouldRetryReferrer,
    refetchOnReconnect: true,
  };
}

export const useResolveReferrer = (referralCode: string | null | undefined) => {
  const code = canonicalReferralCode(referralCode);
  return useQuery({
    ...resolveReferrerQueryOptions(code),
    enabled: code.length > 0,
  });
};
