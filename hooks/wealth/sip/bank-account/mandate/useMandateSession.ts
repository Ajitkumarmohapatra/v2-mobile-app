import { WEALTH_STATUS_POLL_MS } from '@/api/poll-intervals';
import {
  useInvestmentOrderQuery,
  useMandateStatusQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { getErrorStatus } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import {
  classifyMandateLookup,
  normalizeMandateStatus,
  resolveMandatePhase,
  sanitizeMandateFailureReason,
  shouldPollMandateStatus,
  type MandateLookupState,
  type MandatePhase,
} from '@/lib/wealth/mandate-status';
import { isTerminalSipStatus } from '@/lib/wealth/sip-order-status';
import {
  isMandateAttemptFor,
  isMandateWaitExhausted,
  useWealthMandateSessionStore,
} from '@/store/wealth';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

const FLOW = 'wealth_mandate';
const STATUS_API = 'wealth/investment-order/:id/mandate/status';

/** Give up reading the mandate status after this many consecutive failures. */
const MAX_POLL_FAILURES = 5;

/** How often the wait budget is re-checked while an attempt is in flight. */
const WAIT_CHECK_MS = 5_000;

/**
 * The order's own state, kept deliberately separate from the mandate's.
 *
 * A mandate failure is not an order failure: only `order_failed` /
 * `order_cancelled` — or the order 404ing — close an order, and everything up
 * to that point is retried in place against the same order.
 */
export interface MandateOrderState {
  loading: boolean;
  /** The order read failed. Does *not* block AutoPay — the id alone is enough. */
  unreadable: boolean;
  /** `order_failed`, `order_cancelled`, or gone. The only terminal state. */
  closed: boolean;
  /** Which of the two closed states, for the terminal screen's copy. */
  cancelled: boolean;
  status: string | null;
  refetch: () => Promise<unknown>;
}

/** The mandate's own state. Never conflated with the order's. */
export interface MandateStatusState {
  lookup: MandateLookupState;
  /** CREATED | SUBMITTED | APPROVED | REJECTED | CANCELLED, normalized. */
  status: string | null;
  /** The bank's reason, sanitised. Undefined when there is nothing safe to show. */
  failureReason: string | undefined;
  /** The status endpoint could not be read at all. Not a declined mandate. */
  unreadable: boolean;
  refetch: () => Promise<unknown>;
}

export interface MandateSession {
  investmentOrderId: string;
  /** The one value every mandate screen renders from. */
  phase: MandatePhase;
  order: MandateOrderState;
  mandate: MandateStatusState;
  /** Start (or restart) the attempt clock and the failure budgets. */
  beginAttempt: () => void;
  /** Re-read both axes and give the wait a fresh budget. */
  recheck: () => Promise<void>;
  /** Forget this order's attempt entirely. */
  reset: () => void;
}

/**
 * The single source of truth for one order's AutoPay state.
 *
 * Every mandate screen reads this and nothing else. It holds the two axes —
 * *the order* and *the mandate on it* — apart, and only
 * {@link resolveMandatePhase} may combine them, so no screen can invent its own
 * reading of "failed".
 *
 * Status is always the server's answer. The persisted store contributes exactly
 * one thing: when the current attempt started, which is what bounds the wait on
 * a bank that never replies.
 */
export function useMandateSession(investmentOrderId: string): MandateSession {
  const screenFocused = useIsFocused();
  const startAttempt = useWealthMandateSessionStore(
    (s) => s.startMandateAttempt,
  );
  const resetSession = useWealthMandateSessionStore(
    (s) => s.resetMandateSession,
  );

  const orderQuery = useInvestmentOrderQuery(investmentOrderId, {
    enabled: Boolean(investmentOrderId),
  });

  // ── Bounds on waiting ────────────────────────────────────────────────────
  // The bank can leave a mandate unresolved indefinitely and the status endpoint
  // can start failing. Either way the screen has to stop waiting and offer the
  // user something to do, rather than spin on an answer that is not coming.
  const [pollExhausted, setPollExhausted] = useState(false);
  const [waitExhausted, setWaitExhausted] = useState(() => {
    const live = useWealthMandateSessionStore.getState().session;
    return (
      isMandateAttemptFor(live, investmentOrderId) &&
      isMandateWaitExhausted(live)
    );
  });
  const pollFailures = useRef(0);

  const orderClosed =
    getErrorStatus(orderQuery.error) === 404 ||
    isTerminalSipStatus(orderQuery.data?.status);
  const orderLoading = orderQuery.isLoading && !orderQuery.data;

  const statusQuery = useMandateStatusQuery(investmentOrderId, {
    enabled: Boolean(investmentOrderId),
    retry: false,
  });

  /**
   * A failed *refresh* must not discard a status we already read.
   *
   * React Query keeps the last successful body when a later poll errors, and a
   * blip on one tick is not news about the mandate. Only an error with nothing
   * behind it is authoritative; a blip over known data leaves the reading where
   * it was, and repeated failures are caught by the budget below instead —
   * which is what turns a genuinely unreadable status into a recovery state
   * with a CTA rather than one bad tick flipping the screen.
   */
  const observedLookup = classifyMandateLookup({
    enabled: Boolean(investmentOrderId),
    loading: statusQuery.isPending && !statusQuery.isError,
    errorStatus:
      statusQuery.isError && !statusQuery.data
        ? (getErrorStatus(statusQuery.error) ?? 500)
        : undefined,
    status: statusQuery.data?.status,
  });

  /**
   * An answer we already have must survive the next request for it.
   *
   * React Query resets a query that holds *no data* back to `pending` — error
   * cleared, status `pending` — the moment it refetches, and this endpoint's
   * ordinary answer for "no mandate yet" is a 404: an error, and no data. So
   * every mount, every focus and every invalidation re-entered `loading` for
   * one render, and the screen flashed a skeleton over a state it had already
   * settled on. Only the first read of an order may be `loading`; after that
   * the last settled answer stands until a new one replaces it.
   *
   * Latched per order id, so a different SIP never inherits this one's answer.
   */
  const [settledLookup, setSettledLookup] = useState<{
    investmentOrderId: string;
    value: MandateLookupState;
  } | null>(null);
  if (
    observedLookup !== 'loading' &&
    (settledLookup?.investmentOrderId !== investmentOrderId ||
      settledLookup.value !== observedLookup)
  ) {
    setSettledLookup({ investmentOrderId, value: observedLookup });
  }
  const lookup =
    observedLookup === 'loading' &&
    settledLookup?.investmentOrderId === investmentOrderId
      ? settledLookup.value
      : observedLookup;

  const phase = resolveMandatePhase({
    orderClosed,
    orderLoading,
    lookup,
    waitAbandoned: waitExhausted || pollExhausted,
  });

  // Only the focused screen that owns the outcome repeats the read, and only
  // while the outcome is genuinely still open. Every other state reads once.
  const polling = shouldPollMandateStatus({
    hasInvestmentOrder: Boolean(investmentOrderId),
    screenFocused,
    phase,
  });

  const { refetch: refetchStatus } = statusQuery;
  const { refetch: refetchOrder } = orderQuery;

  useEffect(() => {
    if (!polling) return;
    const timer = setInterval(
      () => void refetchStatus(),
      WEALTH_STATUS_POLL_MS,
    );
    return () => clearInterval(timer);
  }, [polling, refetchStatus]);

  /**
   * Regaining focus is the "back from the bank" moment.
   *
   * Both axes are re-read: authorising a mandate moves the order to
   * `mandate_pending`, and the webhook that declines a mandate is also what can
   * cancel its order. Reading only one of them is how a closed order kept
   * offering a retry, and how a live one kept claiming it was closed.
   */
  useFocusEffect(
    useCallback(() => {
      if (!investmentOrderId) return;
      void refetchStatus();
      void refetchOrder();
    }, [investmentOrderId, refetchOrder, refetchStatus]),
  );

  // ── Haptics on the one transition that matters ───────────────────────────
  // Fired from the observed change, never from a stored status — a persisted
  // one would buzz again every time the screen was re-entered.
  const lastLookup = useRef(lookup);
  useEffect(() => {
    const previous = lastLookup.current;
    lastLookup.current = lookup;
    if (previous === lookup) return;
    if (previous !== 'locked' && previous !== 'loading') return;
    if (lookup === 'approved') haptics.success();
    if (lookup === 'failed') haptics.error();
  }, [lookup]);

  // ── Failure budget for the status endpoint ───────────────────────────────
  useEffect(() => {
    if (!statusQuery.error) {
      if (statusQuery.data) pollFailures.current = 0;
      return;
    }
    // 404 is the documented answer for an order with no mandate yet, so it must
    // not burn the budget or read as "we lost the status".
    if (getErrorStatus(statusQuery.error) === 404) {
      pollFailures.current = 0;
      return;
    }

    logApiError(statusQuery.error, {
      api: STATUS_API,
      flow: FLOW,
      screen: 'mandate',
      action: 'poll_status',
      safePayload: {
        investment_order_id: investmentOrderId,
        consecutive_failures: pollFailures.current + 1,
      },
    });

    pollFailures.current += 1;
    if (pollFailures.current === MAX_POLL_FAILURES) {
      setPollExhausted(true);
      // Individual failures stay silent; the single transition into the visible
      // recovery state is the meaningful outcome.
      haptics.error();
    }
  }, [investmentOrderId, statusQuery.data, statusQuery.error]);

  // ── Bound on the bank's silence ──────────────────────────────────────────
  // Re-checked on a timer rather than with a one-shot timeout, so a backgrounded
  // app still notices as soon as it comes back.
  useEffect(() => {
    if (!polling || waitExhausted) return;
    const timer = setInterval(() => {
      const live = useWealthMandateSessionStore.getState().session;
      if (
        isMandateAttemptFor(live, investmentOrderId) &&
        isMandateWaitExhausted(live)
      ) {
        setWaitExhausted(true);
        haptics.error();
      }
    }, WAIT_CHECK_MS);
    return () => clearInterval(timer);
  }, [investmentOrderId, polling, waitExhausted]);

  const beginAttempt = useCallback(() => {
    pollFailures.current = 0;
    setPollExhausted(false);
    setWaitExhausted(false);
    startAttempt(investmentOrderId);
  }, [investmentOrderId, startAttempt]);

  const recheck = useCallback(async () => {
    pollFailures.current = 0;
    setPollExhausted(false);
    setWaitExhausted(false);
    await refetchStatus();
    await refetchOrder();
  }, [refetchOrder, refetchStatus]);

  const reset = useCallback(() => {
    pollFailures.current = 0;
    setPollExhausted(false);
    setWaitExhausted(false);
    resetSession();
  }, [resetSession]);

  return {
    investmentOrderId,
    phase,
    order: {
      loading: orderLoading,
      // A failed *background* refresh must not replace an order already read.
      unreadable: orderQuery.isError && !orderQuery.data,
      closed: orderClosed,
      cancelled:
        String(orderQuery.data?.status ?? '')
          .trim()
          .toLowerCase() === 'order_cancelled',
      status: orderQuery.data?.status ?? null,
      refetch: refetchOrder,
    },
    mandate: {
      lookup,
      status: normalizeMandateStatus(statusQuery.data?.status),
      failureReason: sanitizeMandateFailureReason(
        statusQuery.data?.failureReason,
      ),
      unreadable: lookup === 'error',
      refetch: refetchStatus,
    },
    beginAttempt,
    recheck,
    reset,
  };
}
