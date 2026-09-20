import { useInvestmentOrderQuery } from '@/api/queries/wealth/useWealthQueries';
import {
  getSipOrderOutcome,
  type SipOrderOutcome,
} from '@/api/services/wealth/sip-status-policy';
import {
  isOrderDecided,
  watchInvestmentOrder,
  type OrderWatchVerdict,
} from '@/hooks/wealth/sip/invest/confirm/order-outcome-watch';
import { isQueryUnavailable } from '@/lib/http';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';

export interface SipOrderOutcomeState {
  outcome: SipOrderOutcome;
  status: string | null;
  loading: boolean;
  error: boolean;
  polling: boolean;
  pollTimedOut: boolean;
  retry: () => void;
}

/**
 * Watches an investment order until the backend commits to an outcome.
 *
 * Verifying the consent OTP does not settle the order: it lands on
 * `consent_verified` and core-server places the purchase plan afterwards.
 * Rendering the congratulations card off the OTP response alone would
 * congratulate the user on a SIP that may still fail, so this watches the
 * order and reports `succeeded` once the status is live (`order_placed`, or
 * the legacy `order_active` / `order_paused`) and `failed` on `order_failed`
 * / `order_cancelled`.
 *
 * The query is the render source; the reads come from
 * {@link watchInvestmentOrder}, which owns its requests and publishes every
 * answer into that query's cache entry.
 */
export function useSipOrderOutcome(
  investmentOrderId: string,
): SipOrderOutcomeState {
  const queryClient = useQueryClient();
  // Held here rather than derived so a verdict outlives the watch that
  // produced it: the watch ends, the flag keeps the screen on the outcome.
  const [verdict, setVerdict] = useState<OrderWatchVerdict | null>(null);
  const query = useInvestmentOrderQuery(investmentOrderId, {
    enabled: Boolean(investmentOrderId),
  });

  const status = query.data?.status ?? null;
  const outcome = getSipOrderOutcome(status);
  // The watch keeps reading while the query's own read has failed: its
  // answers land in the same cache entry, so it is the recovery, not a
  // bystander. Only its own verdict that the order cannot be read ends it.
  const shouldPoll =
    Boolean(investmentOrderId) && !isOrderDecided(status) && verdict === null;
  const readFailed =
    verdict === 'unreadable' || (!shouldPoll && isQueryUnavailable(query));

  useEffect(() => {
    if (!shouldPoll) return;
    return watchInvestmentOrder(queryClient, investmentOrderId, setVerdict);
  }, [investmentOrderId, queryClient, shouldPoll]);

  // Clearing the verdict restarts the watch, which reads immediately.
  const retry = useCallback(() => setVerdict(null), []);

  return {
    outcome,
    status: status == null ? null : String(status),
    loading: query.data === undefined && query.isLoading,
    // Settled with no order is a failure to read, not a failed order: the
    // screen must claim neither outcome when it cannot see the status.
    error: readFailed || (query.isSuccess && query.data === undefined),
    polling: shouldPoll,
    pollTimedOut: verdict === 'timed_out' && outcome === 'settling',
    retry,
  };
}
