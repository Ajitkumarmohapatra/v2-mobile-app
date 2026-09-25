import { kycStatusQueryOptions } from '@/api/queries/wealth/useWealthQueries';
import type { WealthKycStatusResponse } from '@/api/types/wealth';
import { logApiError } from '@/lib/observability';
import { resolveKycState } from '@/lib/wealth/kyc-flow';
import type { QueryClient } from '@tanstack/react-query';

/**
 * Attempts and spacing are a rate-limit budget, not a UX choice.
 *
 * `GET /wealth/kyc/status` sits on core-server's global throttle — 20 requests
 * a minute, counted per route handler — and the screen this runs for also
 * watches the same route at {@link WEALTH_STATUS_POLL_MS} while a verification
 * is still in flight. Four attempts leaves that watch its budget for the rest
 * of the minute. Every hop also costs a live provider call server-side, so
 * asking faster does not make the status settle sooner.
 */
const MAX_ATTEMPTS = 4;
const GAP_MS = 1_500;

export interface RecheckKycStatusOptions {
  queryClient: QueryClient;

  journeyCompleted: boolean;
  isCurrent?: () => boolean;
  attempts?: number;
  gapMs?: number;
}

export async function recheckKycStatus({
  queryClient,
  journeyCompleted,
  isCurrent = () => true,
  attempts = MAX_ATTEMPTS,
  gapMs = GAP_MS,
}: RecheckKycStatusOptions): Promise<{
  snapshot: WealthKycStatusResponse;
  updatedAt: number;
} | null> {
  let latestSnapshot: WealthKycStatusResponse | null = null;
  let updatedAt = 0;

  for (let attempt = 0; attempt < attempts; attempt++) {
    if (!isCurrent()) return null;
    try {
      latestSnapshot = await queryClient.fetchQuery(
        kycStatusQueryOptions(queryClient),
      );
      updatedAt = Date.now();
    } catch (error) {
      logApiError(error, {
        api: 'wealth/kyc/status',
        flow: 'wealth_kyc',
        action: 'recheck',
      });

      latestSnapshot = null;
    }
    if (!isCurrent()) return null;

    if (
      latestSnapshot &&
      resolveKycState(latestSnapshot, { journeyCompleted }) !== 'settling'
    ) {
      return { snapshot: latestSnapshot, updatedAt };
    }

    if (attempt < attempts - 1) {
      await new Promise((resolve) => setTimeout(resolve, gapMs));
    }
  }

  return latestSnapshot ? { snapshot: latestSnapshot, updatedAt } : null;
}
