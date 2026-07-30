import { useCallback, useEffect, useRef, useState } from 'react';

import { router } from 'expo-router';

import {
  useAdditionalDetailsEvaluationQuery,
  useMandateStatusQuery,
  useMandateUrlMutation,
  useWealthKycEvaluationQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { useSubmitGuard } from '@/hooks/shared';
import { errorCopy } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import { AppRoute } from '@/lib/routes';
import { sipLockedBackHref } from '@/lib/wealth/sip-back-routing';
import { sipInvestmentOrderRoute } from '@/lib/wealth/sip-navigation';
import {
  isMandateWaitExhausted,
  useWealthMandateSessionStore,
} from '@/store/wealth';

const FLOW = 'wealth_mandate';
const APPROVED = 'APPROVED';
const FAILED = new Set(['REJECTED', 'CANCELLED']);

/** Give up reading the mandate status after this many consecutive failures. */
const MAX_POLL_FAILURES = 5;
/** Longest backend `failureReason` we will surface verbatim. */
const MAX_REASON_LENGTH = 200;

const START_FAILED_COPY = "We couldn't start AutoPay. Please try again.";
const STALLED_COPY =
  "We couldn't confirm your AutoPay with the bank. If you approved it, it may still complete — otherwise tap retry.";

function normalizeStatus(value: string | null | undefined): string | null {
  return value ? value.toUpperCase() : null;
}

function isTerminal(status: string | null): boolean {
  return status === APPROVED || (status != null && FAILED.has(status));
}

export function useMandateFlow(investmentOrderId: string) {
  const session = useWealthMandateSessionStore((s) => s.session);
  const setSession = useWealthMandateSessionStore((s) => s.setMandateSession);
  const resetSession = useWealthMandateSessionStore(
    (s) => s.resetMandateSession,
  );
  const urlMutation = useMandateUrlMutation();
  const [error, setError] = useState<string>();

  // A mandate belongs to *this* order and has been created — persisted, so it
  // survives the hand-off to a bank app or an app restart mid-authorization.
  // Local component state can't: navigating away and back would drop it and
  // silently stop polling on an in-flight mandate.
  const sessionMatchesOrder =
    Boolean(investmentOrderId) &&
    session.investmentOrderId === investmentOrderId &&
    session.status != null;

  const status = normalizeStatus(session.status);
  const terminal = isTerminal(status);

  // The bank can leave a mandate unresolved indefinitely, and the status
  // endpoint can start failing. Either way the screen must stop waiting and
  // give the user something to do — see `stalled` below.
  const [pollExhausted, setPollExhausted] = useState(false);
  const [waitExhausted, setWaitExhausted] = useState(() =>
    isMandateWaitExhausted(session),
  );
  const pollFailures = useRef(0);

  const stalled = !terminal && (pollExhausted || waitExhausted);

  // Poll only while an in-flight mandate exists and hasn't settled — otherwise
  // the status endpoint 404s (no mandate) or is re-hit forever after it settles.
  const shouldPoll = sessionMatchesOrder && !terminal && !stalled;

  const statusQuery = useMandateStatusQuery(investmentOrderId ?? '', {
    enabled: shouldPoll,
    refetchInterval: shouldPoll ? 2500 : false,
  });

  const approved = status === APPROVED;

  // Next-step resolution runs once the mandate is approved.
  const detailsQuery = useAdditionalDetailsEvaluationQuery({
    enabled: approved,
  });
  const kycQuery = useWealthKycEvaluationQuery({ enabled: approved });

  // Fold each poll result into the persisted session (single source of truth).
  useEffect(() => {
    const polled = normalizeStatus(statusQuery.data?.status);
    if (polled) {
      setSession({
        investmentOrderId: investmentOrderId ?? null,
        status: polled,
        failureReason: statusQuery.data?.failureReason ?? null,
      });
    }
  }, [investmentOrderId, setSession, statusQuery.data]);

  // Without a bound, a failing status endpoint leaves the screen on "Waiting
  // for bank confirmation" with no CTA — a dead end with no way forward.
  useEffect(() => {
    if (!statusQuery.error) {
      if (statusQuery.data) pollFailures.current = 0;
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
    if (pollFailures.current >= MAX_POLL_FAILURES) setPollExhausted(true);
  }, [investmentOrderId, statusQuery.data, statusQuery.error]);

  // The bank may simply never resolve. Re-check on every poll tick rather than
  // with a timer, so a backgrounded app still notices on return.
  useEffect(() => {
    if (!shouldPoll || waitExhausted) return;
    const timer = setInterval(() => {
      if (
        isMandateWaitExhausted(useWealthMandateSessionStore.getState().session)
      ) {
        setWaitExhausted(true);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [shouldPoll, waitExhausted]);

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

  const runStart = useCallback(async () => {
    if (!investmentOrderId) {
      setError(
        "We couldn't identify this in-progress investment. Return to Home and resume it again.",
      );
      return;
    }
    setError(undefined);
    // A fresh attempt gets a fresh wait budget and a clean failure count.
    setPollExhausted(false);
    setWaitExhausted(false);
    pollFailures.current = 0;
    // Fresh attempt: clear any stale (possibly terminal) session for this order.
    resetSession();
    try {
      const result = await urlMutation.mutateAsync(investmentOrderId);
      if (!result.url) throw new Error('Mandate authorization URL was missing');
      setSession({
        investmentOrderId,
        redirectUrl: result.url,
        status: 'CREATED',
        failureReason: null,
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
        action: 'start_mandate',
        safePayload: { investment_order_id: investmentOrderId },
      });
      resetSession();
      // Not opted into backend text, so offline and timeout read correctly and
      // everything else stays generic.
      setError(
        errorCopy(cause, {
          api: 'wealth/investment-order/:id/mandate/url',
          fallback: START_FAILED_COPY,
        }),
      );
    }
  }, [investmentOrderId, resetSession, setSession, urlMutation]);

  const resolvingNextStep =
    approved &&
    (detailsQuery.isLoading ||
      detailsQuery.isFetching ||
      kycQuery.isLoading ||
      kycQuery.isFetching);
  const nextStepFailed = approved && (detailsQuery.isError || kycQuery.isError);

  const nextRoute =
    !approved || resolvingNextStep || nextStepFailed
      ? null
      : !detailsQuery.data?.complete
        ? sipInvestmentOrderRoute(
            AppRoute.WealthAdditionalDetailsCompliance,
            investmentOrderId,
          )
        : kycQuery.data?.kycNeeded
          ? sipInvestmentOrderRoute(
              AppRoute.WealthKycDigilocker,
              investmentOrderId,
            )
          : sipInvestmentOrderRoute(AppRoute.SipConsent, investmentOrderId);

  const runRetry = useCallback(async () => {
    if (nextStepFailed) {
      await Promise.all([detailsQuery.refetch(), kycQuery.refetch()]);
      return;
    }
    await runStart();
  }, [detailsQuery, kycQuery, nextStepFailed, runStart]);

  // Ref latches, not `isPending`: React Query flips that on a re-render, so a
  // double tap could otherwise create two mandates against the user's bank.
  const guardedStart = useSubmitGuard(runStart);
  const guardedRetry = useSubmitGuard(runRetry);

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
      }
    },
    [],
  );

  const start = useCallback(
    () => runSafely(() => guardedStart(), 'start_mandate'),
    [guardedStart, runSafely],
  );

  const retry = useCallback(
    () => runSafely(() => guardedRetry(), 'retry_mandate'),
    [guardedRetry, runSafely],
  );

  /**
   * Re-open the authorization page for the mandate already in flight.
   *
   * Distinct from `retry`, which creates a *new* mandate: while the bank has
   * not answered, the user's way forward is the page they closed, not a second
   * ₹1 request against their account.
   */
  const canReopen = Boolean(
    sessionMatchesOrder &&
    !terminal &&
    session.redirectUrl?.startsWith('https://'),
  );

  const reopen = useCallback(() => {
    if (!canReopen) return;
    router.push(
      sipInvestmentOrderRoute(
        AppRoute.SipBankAccountMandateCreate,
        investmentOrderId,
      ),
    );
  }, [canReopen, investmentOrderId]);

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
    router.replace(sipLockedBackHref(investmentOrderId));
  }, [investmentOrderId]);

  // A bank's rejection reason is a genuine domain error and the most useful
  // thing we can show — but it is still untrusted text, so only a short,
  // single-line reason is passed through.
  const rawReason = session.failureReason?.trim();
  const failureReason =
    rawReason && rawReason.length > 0 && rawReason.length <= MAX_REASON_LENGTH
      ? rawReason.replace(/\s+/g, ' ')
      : undefined;

  return {
    start,
    retry,
    /** Re-open the in-flight authorization page. No new mandate is created. */
    reopen,
    canReopen,
    /** Step back to the bank-account list — always a real screen. */
    leave,
    status,
    approved,
    failed: status ? FAILED.has(status) : false,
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
        : stalled
          ? STALLED_COPY
          : undefined),
    nextRoute,
  };
}
