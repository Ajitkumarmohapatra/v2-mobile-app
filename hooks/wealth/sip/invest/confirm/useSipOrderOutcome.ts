import { WEALTH_STATUS_POLL_MS } from '@/api/poll-intervals';
import { useInvestmentOrderQuery } from '@/api/queries/wealth/useWealthQueries';
import {
  getSipOrderOutcome,
  type SipOrderOutcome,
} from '@/api/services/wealth/sip-status-policy';
import { isQueryUnavailable } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import { useCallback, useEffect, useState } from 'react';

const FLOW = 'wealth_sip_consent';
const POLL_INTERVAL_MS = WEALTH_STATUS_POLL_MS;
/** An order still settling after this long is not settling on this screen. */
const MAX_POLL_MS = 60_000;

export interface SipOrderOutcomeState {
  /** Backend verdict on the order, or `settling` while it is still moving. */
  outcome: SipOrderOutcome;
  /** Raw order status, for status-specific copy. */
  status: string | null;
  /** The first read of the order has not returned yet. */
  loading: boolean;
  /** The order could not be read at all — no outcome can be claimed. */
  error: boolean;
  /** The poll is live: the verdict is still pending and being watched. */
  polling: boolean;
  /** Polling gave up before the order settled — offer a manual re-check. */
  pollTimedOut: boolean;
  retry: () => Promise<void>;
}

/**
 * Watches an investment order until the backend commits to an outcome.
 *
 * Verifying the consent OTP does not settle the order: it lands on
 * `consent_verified` and core-server places the purchase plan afterwards.
 * Rendering the congratulations card off the OTP response alone therefore
 * congratulates the user on a SIP that may still fail, so this polls the order
 * and reports `succeeded` once the status is live (`order_placed`, or the
 * legacy `order_active` / `order_paused`) and `failed` on `order_failed` /
 * `order_cancelled`.
 */
export function useSipOrderOutcome(
  investmentOrderId: string,
): SipOrderOutcomeState {
  const [pollTimedOut, setPollTimedOut] = useState(false);
  // Latched from the outcome this hook actually rendered, so the poll is turned
  // off by the same value the screen branches on. Deriving the interval from a
  // separate cache read instead left the two able to disagree — and a poll that
  // disagrees with the screen is a poll that never stops.
  const [settled, setSettled] = useState(false);
  const [readFailed, setReadFailed] = useState(false);

  // A read that keeps failing is not a status that keeps changing: retrying it
  // every 3s forever would hammer the API behind an error screen.
  const shouldPoll = !settled && !pollTimedOut && !readFailed;

  const query = useInvestmentOrderQuery(investmentOrderId, {
    enabled: Boolean(investmentOrderId),
    refetchInterval: shouldPoll ? POLL_INTERVAL_MS : false,
  });

  const status = query.data?.status ?? null;
  const outcome = getSipOrderOutcome(status);
  const queryUnavailable = isQueryUnavailable(query);

  useEffect(() => {
    if (outcome !== 'settling') setSettled(true);
  }, [outcome]);

  useEffect(() => {
    setReadFailed(queryUnavailable);
  }, [queryUnavailable]);

  useEffect(() => {
    if (!shouldPoll) return;
    const timer = setTimeout(() => {
      // A status the policy does not recognise looks exactly like an order that
      // is still settling, and only this line tells the two apart.
      if (__DEV__) {
        console.warn('[sip-outcome] still settling after poll window', status);
      }
      setPollTimedOut(true);
    }, MAX_POLL_MS);
    return () => clearTimeout(timer);
    // `shouldPoll` holds steady for the whole polling run, so the window is
    // armed once per run — and re-armed when a manual re-check restarts it.
    // `status` is read only by the dev log; re-arming on it would make the
    // window restart with every poll and never close.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldPoll]);

  useEffect(() => {
    if (!query.error) return;
    logApiError(query.error, {
      api: 'wealth/investment-order/:id',
      flow: FLOW,
      screen: 'sip_success',
      action: 'poll_order_outcome',
      safePayload: { investment_order_id: investmentOrderId },
    });
  }, [investmentOrderId, query.error]);

  const { refetch } = query;
  const retry = useCallback(async () => {
    setPollTimedOut(false);
    setReadFailed(false);
    await refetch();
  }, [refetch]);

  return {
    outcome,
    status: status == null ? null : String(status),
    loading: query.data === undefined && query.isLoading,
    // Settled with no order is a failure to read, not a failed order: the
    // screen must claim neither outcome when it cannot see the status.
    error: queryUnavailable || (query.isSuccess && query.data === undefined),
    polling: shouldPoll,
    pollTimedOut: pollTimedOut && outcome === 'settling',
    retry,
  };
}
