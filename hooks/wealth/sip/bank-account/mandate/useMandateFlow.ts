import { useCallback, useEffect, useRef, useState } from 'react';

import { router, useFocusEffect, useIsFocused } from 'expo-router';

import { WEALTH_STATUS_POLL_MS } from '@/api/poll-intervals';
import {
  useAdditionalDetailsEvaluationQuery,
  useInvestmentOrderQuery,
  useMandateStatusQuery,
  useMandateUrlMutation,
  useWealthKycEvaluationQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { useSubmitGuard } from '@/hooks/shared';
import { errorCopy, getErrorStatus } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import { AppRoute } from '@/lib/routes';
import {
  isMandateApproved,
  isMandateFailed,
  isMandateTerminal,
  normalizeMandateStatus,
  resolveMandateRetryAction,
  sanitizeMandateFailureReason,
  shouldPollMandateStatus,
} from '@/lib/wealth/mandate-status';
import { sipLockedBackHref } from '@/lib/wealth/sip-back-routing';
import {
  returnToScreen,
  sipInvestmentOrderRoute,
  startNewSip,
} from '@/lib/wealth/sip-navigation';
import { isTerminalSipStatus } from '@/lib/wealth/sip-order-status';
import { resolvePostMandateRoute } from '@/lib/wealth/sip-stage';
import {
  isMandateWaitExhausted,
  useWealthMandateSessionStore,
} from '@/store/wealth';

const FLOW = 'wealth_mandate';

/** Give up reading the mandate status after this many consecutive failures. */
const MAX_POLL_FAILURES = 5;

const START_FAILED_COPY = "We couldn't start AutoPay. Please try again.";
const REOPEN_FAILED_COPY =
  "We couldn't reopen your bank's page. Your AutoPay request is unaffected — please try again.";
const STALLED_COPY =
  "We couldn't confirm your AutoPay with the bank. If you approved it, it may still complete — otherwise tap retry.";
const ORDER_GONE_COPY =
  'This SIP is no longer available. Start a new SIP to invest.';
/** A declined mandate on an order that is still open. */
const MANDATE_DECLINED_COPY =
  'Your bank did not approve AutoPay. This SIP is still open — try AutoPay again.';

export function useMandateFlow(investmentOrderId: string) {
  const session = useWealthMandateSessionStore((s) => s.session);
  const setSession = useWealthMandateSessionStore((s) => s.setMandateSession);
  const resetSession = useWealthMandateSessionStore(
    (s) => s.resetMandateSession,
  );
  const urlMutation = useMandateUrlMutation();
  const orderQuery = useInvestmentOrderQuery(investmentOrderId, {
    enabled: Boolean(investmentOrderId),
  });
  const [error, setError] = useState<string>();

  // A mandate belongs to *this* order and has been created — persisted, so it
  // survives the hand-off to a bank app or an app restart mid-authorization.
  // Local component state can't: navigating away and back would drop it and
  // silently stop polling on an in-flight mandate.
  const sessionMatchesOrder =
    Boolean(investmentOrderId) &&
    session.investmentOrderId === investmentOrderId &&
    session.status != null;

  // Scoped to the session's own order: a persisted session outlives the order
  // it was written for, and an unscoped read let one order's outcome — an
  // approval, or a rejection — be shown on the screen of a different one.
  const status = sessionMatchesOrder
    ? normalizeMandateStatus(session.status)
    : null;
  const terminal = isMandateTerminal(status);
  /** Declared with `terminal`: the retry policy below reads it. */
  const failed = isMandateFailed(status);

  // The bank can leave a mandate unresolved indefinitely, and the status
  // endpoint can start failing. Either way the screen must stop waiting and
  // give the user something to do — see `stalled` below.
  const [pollExhausted, setPollExhausted] = useState(false);
  const [waitExhausted, setWaitExhausted] = useState(
    () =>
      session.investmentOrderId === investmentOrderId &&
      isMandateWaitExhausted(session),
  );
  const pollFailures = useRef(0);
  /**
   * Core-server answered "no mandate for this order" (404).
   *
   * That is a legitimate state, not a failure: it is what every order looks
   * like before its first mandate. Stop asking until we create one.
   */
  const [mandateMissing, setMandateMissing] = useState(false);
  /** The investment order itself 404s — see {@link ORDER_GONE_COPY}. */
  const [orderGone, setOrderGone] = useState(false);
  const verificationFocused = useIsFocused();

  // V1 starts verification only after focus returns from its WebView. Keep that
  // ownership rule explicit in V2 as well: an unfocused/mounted screen never
  // keeps a polling observer alive underneath the authorization route.
  const { refetch: refetchOrder } = orderQuery;

  useFocusEffect(
    useCallback(() => {
      const liveSession = useWealthMandateSessionStore.getState().session;
      if (
        liveSession.investmentOrderId === investmentOrderId &&
        liveSession.redirectUrl
      ) {
        // A URL is spent once no WebView owns it. Clearing it also recovers an
        // app restart or hardware-back return without creating a new mandate.
        setSession({ redirectUrl: null });
        void refetchOrder();
      }
    }, [investmentOrderId, refetchOrder, setSession]),
  );

  const stalled = !terminal && (pollExhausted || waitExhausted);

  // Read the server *before* trusting the session. A session is per-install:
  // after a reinstall or a device switch an already-approved order looked
  // brand new, and the only CTA on offer (create a mandate) could then do
  // nothing but 409. The status endpoint is the one thing that knows.
  const shouldPoll = shouldPollMandateStatus({
    hasInvestmentOrder: Boolean(investmentOrderId),
    verificationFocused,
    authorizationOpen: Boolean(session.redirectUrl) || urlMutation.isPending,
    terminal,
    stalled,
    mandateMissing,
    orderGone,
  });

  const statusQuery = useMandateStatusQuery(investmentOrderId ?? '', {
    enabled: shouldPoll,
    // Only keep re-asking for a mandate we know exists; the bootstrap read
    // above is a single call.
    refetchInterval:
      shouldPoll && sessionMatchesOrder ? WEALTH_STATUS_POLL_MS : false,
    // The explicit five-failure budget counts requests, not React Query's
    // hidden retries multiplied by each interval tick.
    retry: false,
  });

  const approved = isMandateApproved(status);

  // Next-step resolution runs once the mandate is approved.
  const detailsQuery = useAdditionalDetailsEvaluationQuery({
    enabled: approved,
  });
  // Read on its own condition. Chaining this on the details gate meant KYC
  // truth only existed for users who already had every detail on file, so the
  // step after details was picked without ever asking.
  const kycQuery = useWealthKycEvaluationQuery({ enabled: approved });

  // Fold each poll result into the persisted session (single source of truth).
  useEffect(() => {
    const polled = normalizeMandateStatus(statusQuery.data?.status);
    if (polled) {
      const currentWasActive =
        sessionMatchesOrder &&
        Boolean(session.startedAt) &&
        !isMandateTerminal(status);
      if (currentWasActive && isMandateTerminal(polled)) {
        if (isMandateApproved(polled)) haptics.success();
        else haptics.error();
      }
      setMandateMissing(false);
      setSession({
        investmentOrderId: investmentOrderId ?? null,
        status: polled,
        failureReason: statusQuery.data?.failureReason ?? null,
      });
    }
  }, [
    investmentOrderId,
    session.startedAt,
    sessionMatchesOrder,
    setSession,
    status,
    statusQuery.data,
  ]);

  // Without a bound, a failing status endpoint leaves the screen on "Waiting
  // for bank confirmation" with no CTA — a dead end with no way forward.
  useEffect(() => {
    if (!statusQuery.error) {
      if (statusQuery.data) pollFailures.current = 0;
      return;
    }

    // 404 is the documented answer for an order that has no mandate yet, so it
    // must not burn the failure budget or read as "we lost the status".
    if (getErrorStatus(statusQuery.error) === 404) {
      pollFailures.current = 0;
      if (sessionMatchesOrder) resetSession();
      setMandateMissing(true);
      return;
    }

    logApiError(statusQuery.error, {
      api: 'wealth/investment-order/:id/mandate/status',
      flow: FLOW,
      screen: 'mandate_feedback',
      action: 'poll_status',
      safePayload: {
        investment_order_id: investmentOrderId,
        consecutive_failures: pollFailures.current + 1,
      },
    });

    pollFailures.current += 1;
    if (pollFailures.current === MAX_POLL_FAILURES) {
      setPollExhausted(true);
      // Individual poll failures stay silent. The single terminal transition
      // into the visible retry state is the meaningful outcome.
      haptics.error();
    }
  }, [
    investmentOrderId,
    resetSession,
    sessionMatchesOrder,
    statusQuery.data,
    statusQuery.error,
  ]);

  // The bank may simply never resolve. Re-check on every poll tick rather than
  // with a timer, so a backgrounded app still notices on return.
  useEffect(() => {
    if (!shouldPoll || waitExhausted) return;
    const timer = setInterval(() => {
      const live = useWealthMandateSessionStore.getState().session;
      if (
        live.investmentOrderId === investmentOrderId &&
        isMandateWaitExhausted(live)
      ) {
        setWaitExhausted(true);
        haptics.error();
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [investmentOrderId, shouldPoll, waitExhausted]);

  useEffect(() => {
    if (detailsQuery.error) {
      logApiError(detailsQuery.error, {
        api: 'wealth/additional-details/evaluation',
        flow: FLOW,
        screen: 'mandate_feedback',
        action: 'resolve_next_step',
        safePayload: { investment_order_id: investmentOrderId },
      });
    }
    if (kycQuery.error) {
      logApiError(kycQuery.error, {
        api: 'wealth/kyc/evaluation',
        flow: FLOW,
        screen: 'mandate_feedback',
        action: 'resolve_next_step',
        safePayload: { investment_order_id: investmentOrderId },
      });
    }
  }, [detailsQuery.error, investmentOrderId, kycQuery.error]);

  /**
   * Fetch an authorization URL and open the bank page with it.
   *
   * Always a fresh URL, for both the first attempt and every re-open: the token
   * the bank hands back is **single-use**, so re-pushing a stored link lands the
   * user on a dead page. Re-asking is safe — core-server's `upsertMandate`
   * returns the *existing* mandate while it is CREATED or SUBMITTED and only
   * re-authorises it, so no second mandate (and no second bank authorization) is
   * ever created for the same order.
   *
   * `mode` differs only in what it does to the session: a fresh attempt clears
   * it, a re-open keeps the mandate it is re-entering.
   */
  const requestAuthorization = useCallback(
    async (mode: 'start' | 'reopen') => {
      if (!investmentOrderId) {
        setError(
          "We couldn't identify this in-progress investment. Return to Home and resume it again.",
        );
        haptics.error();
        return;
      }
      setError(undefined);
      // Either way the user is actively trying again, so the wait budget and
      // the failure count start over.
      setPollExhausted(false);
      setWaitExhausted(false);
      setMandateMissing(false);
      pollFailures.current = 0;
      // Fresh attempt only: clear any stale (possibly terminal) session. A
      // re-open is the *same* mandate, so its session is kept and patched.
      if (mode === 'start') resetSession();
      try {
        const result = await urlMutation.mutateAsync(investmentOrderId);
        if (!result.url) {
          throw new Error('Mandate authorization URL was missing');
        }
        setSession({
          investmentOrderId,
          redirectUrl: result.url,
          // A re-open must not overwrite a status the poll has already moved
          // past; only a fresh attempt asserts CREATED.
          ...(mode === 'start'
            ? { status: 'CREATED', failureReason: null }
            : {}),
          startedAt: Date.now(),
        });
        // Stay inside the app: the authorization page renders in our own
        // WebView, so the user keeps our chrome and returns by closing rather
        // than switching back from a browser. Closing it proves nothing — the
        // status poll above decides the outcome.
        router.push(
          sipInvestmentOrderRoute(
            AppRoute.SipBankAccountMandateCreate,
            investmentOrderId,
          ),
        );
      } catch (cause) {
        logApiError(cause, {
          api: 'wealth/investment-order/:id/mandate/url',
          flow: FLOW,
          screen: 'mandate_feedback',
          action: mode === 'start' ? 'start_mandate' : 'reopen_mandate',
          safePayload: { investment_order_id: investmentOrderId },
        });

        const errorStatus = getErrorStatus(cause);

        // A conflict says a mandate already exists, not what state it is in.
        // Read the exact mandate before advancing; local inference here could
        // skip authorization or show approval for the wrong outcome.
        if (errorStatus === 409) {
          const refreshed = await statusQuery.refetch();
          const refreshedStatus = normalizeMandateStatus(
            refreshed.data?.status,
          );
          if (refreshedStatus) {
            setMandateMissing(false);
            setSession({
              investmentOrderId,
              status: refreshedStatus,
              failureReason: refreshed.data?.failureReason ?? null,
            });
            if (!isMandateApproved(refreshedStatus)) {
              setError(
                'AutoPay already exists for this SIP. Continue the existing bank authorization.',
              );
              if (!isMandateTerminal(refreshedStatus)) haptics.error();
            }
            return;
          }
          setError(
            "AutoPay already exists, but we couldn't confirm its status. Check your connection and retry.",
          );
          haptics.error();
          return;
        }

        // This endpoint also 404s for a missing/old bank reference, so verify
        // the exact order and mandate before declaring the SIP dead.
        if (errorStatus === 404) {
          const [mandateRefresh, orderRefresh] = await Promise.all([
            statusQuery.refetch(),
            orderQuery.refetch(),
          ]);
          const refreshedStatus = normalizeMandateStatus(
            mandateRefresh.data?.status,
          );
          if (refreshedStatus) {
            setMandateMissing(false);
            setSession({
              investmentOrderId,
              status: refreshedStatus,
              failureReason: mandateRefresh.data?.failureReason ?? null,
            });
            setError(
              isMandateApproved(refreshedStatus)
                ? undefined
                : REOPEN_FAILED_COPY,
            );
            if (!isMandateTerminal(refreshedStatus)) haptics.error();
            return;
          }
          if (orderRefresh.data) {
            setMandateMissing(true);
            if (mode === 'start') resetSession();
            setError(
              "We couldn't start AutoPay with the linked bank. Return to the SIP and check the bank account before retrying.",
            );
            haptics.error();
            return;
          }
          if (getErrorStatus(orderRefresh.error) === 404) {
            resetSession();
            setOrderGone(true);
            setError(ORDER_GONE_COPY);
            haptics.error();
            return;
          }
          setError(
            "We couldn't confirm whether this SIP is still available. Check your connection and retry.",
          );
          haptics.error();
          return;
        }

        // A failed re-open leaves the mandate exactly as it was — it is still
        // in flight with the bank, and clearing the session here would strand
        // the poll that is watching it.
        if (mode === 'start') resetSession();
        // Not opted into backend text, so offline and timeout read correctly and
        // everything else stays generic.
        setError(
          errorCopy(cause, {
            api: 'wealth/investment-order/:id/mandate/url',
            fallback: mode === 'start' ? START_FAILED_COPY : REOPEN_FAILED_COPY,
          }),
        );
        haptics.error();
      }
    },
    [
      investmentOrderId,
      orderQuery,
      resetSession,
      setSession,
      statusQuery,
      urlMutation,
    ],
  );

  const resolvingNextStep =
    approved &&
    (detailsQuery.isLoading ||
      detailsQuery.isFetching ||
      (detailsQuery.data?.complete === true &&
        (kycQuery.isLoading || kycQuery.isFetching)));
  const nextStepFailed =
    approved &&
    (detailsQuery.isError ||
      (detailsQuery.data?.complete === true && kycQuery.isError));

  const nextRouteBase = resolvePostMandateRoute({
    additionalDetailsComplete: detailsQuery.data?.complete ?? null,
    kycNeeded: kycQuery.data?.kycNeeded ?? null,
  });
  const nextRoute =
    approved && !resolvingNextStep && !nextStepFailed && nextRouteBase
      ? sipInvestmentOrderRoute(nextRouteBase, investmentOrderId)
      : null;

  // Every URL request for this order shares one ref latch. Separate guards for
  // start/retry/reopen allowed two differently-labelled buttons to dispatch
  // the same mutation before either React Query state had re-rendered.
  const guardedAuthorization = useSubmitGuard(requestAuthorization);

  /** Last-resort catch so an unexpected throw never escapes to the console. */
  const runSafely = useCallback(
    async (action: () => Promise<unknown>, actionName: string) => {
      try {
        await action();
      } catch (cause) {
        logApiError(cause, {
          api: 'wealth/investment-order/:id/mandate',
          flow: FLOW,
          screen: 'mandate_feedback',
          action: actionName,
          safePayload: { unexpected: true },
        });
        setError(START_FAILED_COPY);
        haptics.error();
      }
    },
    [],
  );

  const start = useCallback(
    () =>
      runSafely(
        () => guardedAuthorization(sessionMatchesOrder ? 'reopen' : 'start'),
        'start_mandate',
      ),
    [guardedAuthorization, runSafely, sessionMatchesOrder],
  );

  const retry = useCallback(
    () =>
      runSafely(async () => {
        const action = resolveMandateRetryAction({
          additionalDetailsFailed: detailsQuery.isError,
          kycFailed: kycQuery.isError,
          statusStalled: stalled,
          mandateExists: sessionMatchesOrder,
          mandateFailed: failed,
        });
        switch (action) {
          case 'retry_additional_details':
            await detailsQuery.refetch();
            return;
          case 'retry_kyc':
            await kycQuery.refetch();
            return;
          case 'retry_status':
            setPollExhausted(false);
            setWaitExhausted(false);
            pollFailures.current = 0;
            if (sessionMatchesOrder) setSession({ startedAt: Date.now() });
            await statusQuery.refetch();
            return;
          case 'authorize_existing':
            await guardedAuthorization('reopen');
            return;
          case 'authorize_new':
            await guardedAuthorization('start');
        }
      }, 'retry_mandate'),
    [
      detailsQuery,
      failed,
      guardedAuthorization,
      kycQuery,
      runSafely,
      setSession,
      sessionMatchesOrder,
      stalled,
      statusQuery,
    ],
  );

  /**
   * Re-open the authorization page for the mandate already in flight.
   *
   * Deliberately *not* gated on a stored `redirectUrl`: the bank's token is
   * single-use, so a link that has already been opened is dead. Every re-open
   * asks for a new one. What makes that safe is that core-server hands back the
   * same mandate while it is CREATED or SUBMITTED — this re-authorises the
   * mandate the user already has, it does not create a second one.
   */
  const canReopen = Boolean(
    investmentOrderId && sessionMatchesOrder && !terminal && !orderGone,
  );

  const reopen = useCallback(
    () =>
      runSafely(
        () =>
          canReopen
            ? guardedAuthorization('reopen')
            : Promise.resolve(undefined),
        'reopen_mandate',
      ),
    [canReopen, guardedAuthorization, runSafely],
  );

  /**
   * Leave the mandate step for *this order's* details page.
   *
   * Not the bank-account list: reaching this screen means the bank is already
   * linked, and core-server refuses to move an order's bank once a mandate
   * exists — so sending the user back to pick another bank offered an edit that
   * could only fail, and left the amount screen reachable underneath it.
   *
   * Not a plain `back` either: this screen is entered with `replace`, so a pop
   * goes past the whole SIP flow onto whatever happens to be beneath it.
   */
  const leave = useCallback(() => {
    // A dead order has no details page left to return to.
    if (orderGone) {
      returnToScreen(sipLockedBackHref(null));
      return;
    }
    returnToScreen(sipLockedBackHref(investmentOrderId));
  }, [investmentOrderId, orderGone]);

  /**
   * Has the *order* ended, as opposed to the mandate on it?
   *
   * Only `order_cancelled` / `order_failed` — and a 404 — close an order. A
   * declined mandate does not: the order stays at `bank_linked` /
   * `mandate_pending` and accepts another mandate, which is why the retry is
   * offered against this order instead of a new SIP.
   */
  const orderTerminal = isTerminalSipStatus(orderQuery.data?.status);
  const orderClosed = orderGone || orderTerminal;
  /** Cancelled and failed end the same way but did not happen for the same reason. */
  const orderCancelled =
    String(orderQuery.data?.status ?? '')
      .trim()
      .toLowerCase() === 'order_cancelled';

  /**
   * Confirm the order after a declined mandate.
   *
   * The webhook that fails a mandate is also what can cancel its order, and the
   * order read here may predate it. One re-read decides which of the two things
   * the user is actually looking at: a retryable order, or a closed one.
   */
  const declineChecked = useRef<string | null>(null);
  useEffect(() => {
    if (!failed || !investmentOrderId) return;
    if (declineChecked.current === investmentOrderId) return;
    declineChecked.current = investmentOrderId;
    void orderQuery.refetch();
  }, [failed, investmentOrderId, orderQuery]);

  /**
   * Another mandate attempt against this same order.
   *
   * The **order** decides this, never the mandate. A wrong UPI PIN ends the
   * authorization attempt, not the SIP: core-server issues a fresh mandate for
   * an order that is still open, so anything short of `order_failed` /
   * `order_cancelled` is retried in place. Reading a dead mandate as a dead
   * order is what put "Start a new SIP" in front of users who had mistyped a
   * PIN — and taking it stacked a second order on the first, which is where
   * "Couldn't load this SIP" came from one step later.
   */
  const canRetryMandate = failed && !orderClosed && Boolean(investmentOrderId);

  /**
   * Begin a brand-new SIP. Only ever correct once the order itself is closed.
   *
   * `startNewSip` clears every order-scoped store first, so the amount screen
   * can only create — never silently edit the order left behind.
   */
  const startAgain = useCallback(() => {
    resetSession();
    startNewSip();
  }, [resetSession]);

  const failureReason = sessionMatchesOrder
    ? sanitizeMandateFailureReason(session.failureReason)
    : undefined;

  return {
    start,
    retry,
    /** Re-open the in-flight authorization page. No new mandate is created. */
    reopen,
    canReopen,
    /** Step back to the bank-account list — always a real screen. */
    leave,
    /** Abandon this order for a fresh SIP. Only valid once it is closed. */
    startAgain,
    /**
     * `GET /investment-order/:id` says this order is over — `order_failed`,
     * `order_cancelled`, or gone. The only state where a fresh SIP is the
     * answer, and the one the terminal screen renders. A declined mandate on an
     * open order is never this.
     */
    orderClosed,
    /** Which of the two closed states it is, for the terminal screen's copy. */
    orderCancelled,
    /** The mandate was declined but the order behind it is still workable. */
    canRetryMandate,
    status,
    approved,
    failed,
    failureReason,
    /** Waiting was abandoned — the bank never answered, or we lost the status. */
    stalled,
    // One flag for URL fetch, the pending poll, and next-step resolution.
    loading:
      urlMutation.isPending ||
      (shouldPoll && statusQuery.isFetching && !status) ||
      resolvingNextStep,
    // Must go false once stalled: the screen hides its only CTA while pending,
    // which would leave the user on a dead-end screen with nothing to tap.
    pending: sessionMatchesOrder && status !== null && !terminal && !stalled,
    error:
      error ??
      (nextStepFailed
        ? "AutoPay succeeded, but we couldn't resolve the next step. Tap retry."
        : failed
          ? (failureReason ??
            (canRetryMandate ? MANDATE_DECLINED_COPY : ORDER_GONE_COPY))
          : stalled
            ? STALLED_COPY
            : undefined),
    nextRoute,
  };
}
