import { kycStatusQueryOptions } from '@/api/queries/wealth/useWealthQueries';
import { WEALTH_QUERY_KEYS } from '@/api/queries/wealth/wealth-query-keys';
import type { WealthKycStatusResponse } from '@/api/types/wealth';
import { resolveKycReturn } from '@/lib/wealth/kyc-flow';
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
  /** @see WealthKycSessionSnapshot.journeyCompleted */
  journeyCompleted: boolean;
  attempts?: number;
  gapMs?: number;
}

/**
 * One authoritative read of KYC status after the user comes back from the
 * provider, before the screen commits to showing them anything.
 *
 * The app cannot decide what to offer from what it remembers. Core-server
 * reflects a finished DigiLocker in two writes — its identity callback flips
 * the request to `esign_required`, its e-sign callback marks it `submitted` —
 * and a WebView that closes between them, or a provider that has not settled
 * yet, leaves the remembered status a step behind the truth. Rendering from
 * that memory is what offered a completed user "Continue to DigiLocker".
 *
 * So: ask, briefly, until the answer is actionable. Bounded on purpose — this
 * is a re-check, never a poll. When it ends without one, the caller's own
 * status watch takes over.
 *
 * @returns The last status seen, or null if every attempt failed.
 */
export async function recheckKycStatus({
  queryClient,
  journeyCompleted,
  attempts = MAX_ATTEMPTS,
  gapMs = GAP_MS,
}: RecheckKycStatusOptions): Promise<WealthKycStatusResponse | null> {
  let last: WealthKycStatusResponse | null = null;

  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      last = await queryClient.fetchQuery(kycStatusQueryOptions(queryClient));
    } catch {
      // A failed read is not an answer, but a cached one from the screen behind
      // the WebView still beats deciding from nothing.
      last =
        queryClient.getQueryData<WealthKycStatusResponse>(
          WEALTH_QUERY_KEYS.kycStatus,
        ) ?? last;
    }

    if (
      last &&
      resolveKycReturn({
        status: last.status,
        completedSteps: last.completedSteps,
        journeyCompleted,
      }) !== 'settling'
    ) {
      return last;
    }

    if (attempt < attempts - 1) {
      await new Promise((resolve) => setTimeout(resolve, gapMs));
    }
  }

  return last;
}
