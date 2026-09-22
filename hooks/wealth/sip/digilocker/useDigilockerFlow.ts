import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { WEALTH_STATUS_POLL_MS } from '@/api/poll-intervals';
import {
  useInitWealthKycMutation,
  useStartWealthKycIdentityVerificationMutation,
  useWealthKycEvaluationQuery,
  useWealthKycStatusQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type { InitWealthKycResponse } from '@/api/types/wealth';
import { useSubmitGuard } from '@/hooks/shared';
import { errorCopy } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import { AppRoute } from '@/lib/routes';
import { useLatestRef } from '@/lib/utils';
import {
  classifyAdditionalDetailFields,
  resolveAdditionalDetailsStage,
} from '@/lib/wealth/additional-details-flow';
import { ADDITIONAL_DETAILS_STEP_ROUTES } from '@/lib/wealth/additional-details-routes';
import { getKycInitAction, resolveKycReturn } from '@/lib/wealth/kyc-flow';
import { recheckKycStatus } from '@/lib/wealth/kyc-status-recheck';
import { sipOrderScopedRoute } from '@/lib/wealth/sip-navigation';
import { useWealthKycSessionStore } from '@/store/wealth';
import { useQueryClient } from '@tanstack/react-query';
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

const FLOW = 'wealth_kyc';
const MAX_POLL_FAILURES = 5;
/** Counted in polls, so it tracks the interval: ~2 minutes of waiting. */
const MAX_PENDING_POLLS = 30;

const FAILURE_COPY: Record<'rejected' | 'expired', string> = {
  rejected:
    'Your KYC was rejected. Restart verification, or contact support for help.',
  expired: 'Your KYC session expired. Restart verification to continue.',
};

export function useDigilockerFlow(investmentOrderId: string) {
  const screenFocused = useIsFocused();
  const screenFocusedRef = useLatestRef(screenFocused);
  const evaluation = useWealthKycEvaluationQuery();
  const init = useInitWealthKycMutation();
  const identity = useStartWealthKycIdentityVerificationMutation();
  const session = useWealthKycSessionStore((state) => state.session);
  const hydrated = useWealthKycSessionStore((state) => state._hasHydrated);
  const setSession = useWealthKycSessionStore((state) => state.setKycSession);
  const resetSession = useWealthKycSessionStore(
    (state) => state.resetKycSession,
  );

  const queryClient = useQueryClient();
  const [error, setError] = useState<string>();
  const [reconciling, setReconciling] = useState(false);
  const pollFailures = useRef(0);
  const pendingPolls = useRef(0);
  const resuming = useRef(false);
  // Armed on arrival and re-armed every time this screen loses focus, so one
  // return from the provider buys exactly one re-check.
  const reconcileArmed = useRef(true);

  /**
   * What the backend's last word means for this screen. One rule, shared with
   * the re-check below, so a status can never mean two things at once here.
   */
  const resolution = resolveKycReturn({
    status: session.lastStatus,
    completedSteps: session.completedSteps,
    journeyCompleted: session.journeyCompleted,
  });
  const complete =
    evaluation.data?.kycNeeded === false || resolution === 'complete';
  const failed = resolution === 'failed';
  const failedStatus = session.lastStatus?.toLowerCase();
  const failureCopy =
    failed && (failedStatus === 'rejected' || failedStatus === 'expired')
      ? FAILURE_COPY[failedStatus]
      : undefined;
  // The backend's verdict outranks anything this screen said on its own.
  const surfacedError = failureCopy ?? error;
  /** Backend's own record of the hops already behind us. */
  const digilockerDone =
    session.completedSteps?.includes('DIGILOCKER_REDIRECT') === true;

  /**
   * A verification is out there and we are waiting on its verdict.
   *
   * Distinct from "a request is in flight": the wait spans the gaps between
   * polls too. Reading it off `isFetching` made this screen fall back to the
   * authorize view between ticks, so a user who had just finished DigiLocker
   * watched "Verify your identity" blink at them while KYC was mid-flight.
   */
  const awaitingVerdict =
    hydrated &&
    session.awaitingExternalReturn &&
    !complete &&
    !failed &&
    !error;

  // The re-check owns the route while it runs; two watchers on one throttled
  // endpoint is how a wait turns into a 429.
  const shouldPoll = screenFocused && awaitingVerdict && !reconciling;

  const status = useWealthKycStatusQuery({
    enabled: shouldPoll,
    refetchInterval: shouldPoll ? WEALTH_STATUS_POLL_MS : false,
  });

  // A disabled observer still receives cache updates produced by the focused
  // redirect screen. Only this screen's active polling owner may consume those
  // updates, advance budgets, mutate the session or emit haptics.
  useEffect(() => {
    if (!shouldPoll || !status.data) return;
    pollFailures.current = 0;
    const next = resolveKycReturn({
      status: status.data.status,
      completedSteps: status.data.completedSteps,
      journeyCompleted: session.journeyCompleted,
    });
    if (next === 'settling') {
      pendingPolls.current += 1;
      if (pendingPolls.current >= MAX_PENDING_POLLS) {
        setSession({ awaitingExternalReturn: false, journeyCompleted: false });
        setError(
          'Your KYC is taking longer than expected. Retry to check again.',
        );
        haptics.error();
        return;
      }
    } else {
      pendingPolls.current = 0;
    }
    if (session.awaitingExternalReturn && next === 'complete') {
      haptics.success();
    } else if (session.awaitingExternalReturn && next === 'failed') {
      haptics.error();
    }
    setSession({
      lastStatus: status.data.status,
      completedSteps: status.data.completedSteps,
      // Only a status still on the move keeps the watch — and the completed
      // journey it belongs to — alive.
      awaitingExternalReturn: next === 'settling',
      journeyCompleted: next === 'settling' && session.journeyCompleted,
    });
  }, [
    session.awaitingExternalReturn,
    session.journeyCompleted,
    setSession,
    shouldPoll,
    status.data,
    status.dataUpdatedAt,
  ]);

  useEffect(() => {
    if (!shouldPoll || !status.error) return;
    pollFailures.current += 1;
    logApiError(status.error, {
      api: 'wealth/kyc/status',
      flow: FLOW,
      screen: 'kyc_status',
      action: 'poll_status',
      safePayload: { consecutive_failures: pollFailures.current },
    });
    if (pollFailures.current >= MAX_POLL_FAILURES) {
      setSession({ awaitingExternalReturn: false, journeyCompleted: false });
      setError("We couldn't confirm your KYC status. Please retry.");
      haptics.error();
    }
  }, [setSession, shouldPoll, status.error]);

  const routeFromMissingFields = useCallback(
    (fields: readonly string[], tactile: boolean) => {
      const classified = classifyAdditionalDetailFields(fields);
      const stage = resolveAdditionalDetailsStage(classified);
      if (stage === 'blocked' || stage === 'kyc') {
        setError(
          'Some identity details need support before KYC can continue. Contact us for help.',
        );
        if (tactile) haptics.error();
        return;
      }
      router.replace(
        sipOrderScopedRoute(
          ADDITIONAL_DETAILS_STEP_ROUTES[stage],
          investmentOrderId,
        ),
      );
    },
    [investmentOrderId],
  );

  const applyInitResult = useCallback(
    async (result: InitWealthKycResponse, tactile: boolean) => {
      if (!screenFocusedRef.current) return;
      setSession({
        nextStep: result.nextStep,
        completedSteps: result.completedSteps,
        redirectUrl: result.redirectUrl,
        missingFields: result.missingFields,
        errorCode: result.errorCode,
        alreadyDone: result.alreadyDone,
        lastStatus: result.alreadyDone ? 'submitted' : null,
      });

      const action = getKycInitAction(result);
      if (action === 'complete') {
        setSession({ awaitingExternalReturn: false, journeyCompleted: false });
        return;
      }
      if (action === 'details') {
        setSession({ awaitingExternalReturn: false, journeyCompleted: false });
        routeFromMissingFields(result.missingFields, tactile);
        return;
      }
      if (action === 'signature') {
        setSession({ awaitingExternalReturn: false, journeyCompleted: false });
        router.push(
          sipOrderScopedRoute(AppRoute.WealthKycSignature, investmentOrderId),
        );
        return;
      }
      if (action === 'redirect') {
        let redirectUrl = result.redirectUrl;
        if (!redirectUrl && result.nextStep === 'DIGILOCKER_REDIRECT') {
          const redirect = await identity.mutateAsync();
          if (!screenFocusedRef.current) return;
          redirectUrl = redirect.redirectUrl;
        }
        if (!redirectUrl || !redirectUrl.startsWith('https://')) {
          throw new Error('KYC redirect URL was unavailable');
        }
        // A journey we are starting, not one we are coming back from: nothing
        // to reconcile until the browser hands the user back.
        reconcileArmed.current = false;
        setSession({
          redirectUrl,
          awaitingExternalReturn: true,
          journeyCompleted: false,
          lastStatus: null,
        });
        router.push(
          sipOrderScopedRoute(
            AppRoute.WealthKycDigilockerRedirect,
            investmentOrderId,
          ),
        );
        return;
      }
      setSession({ awaitingExternalReturn: true, journeyCompleted: false });
    },
    [
      identity,
      investmentOrderId,
      routeFromMissingFields,
      screenFocusedRef,
      setSession,
    ],
  );

  const runInitialize = useCallback(
    async (fresh = false) => {
      if (!screenFocusedRef.current) return;
      if (evaluation.data?.kycNeeded === false) return;
      setError(undefined);
      pendingPolls.current = 0;
      pollFailures.current = 0;
      if (fresh) resetSession();
      try {
        const initialized = await init.mutateAsync();
        if (!screenFocusedRef.current) return;
        await applyInitResult(initialized, fresh);
      } catch (cause) {
        if (!screenFocusedRef.current) return;
        logApiError(cause, {
          api: 'wealth/kyc/initiation',
          flow: FLOW,
          screen: 'kyc_authorize',
          action: fresh ? 'start' : 'resume',
          safePayload: { is_fresh: fresh },
        });
        setSession({ awaitingExternalReturn: false, journeyCompleted: false });
        setError(
          errorCopy(cause, {
            api: 'wealth/kyc/initiation',
            fallback: "We couldn't continue KYC. Please retry.",
          }),
        );
        if (fresh) haptics.error();
      }
    },
    [
      applyInitResult,
      evaluation.data?.kycNeeded,
      init,
      resetSession,
      screenFocusedRef,
      setSession,
    ],
  );

  const guardedInitialize = useSubmitGuard(runInitialize);
  const start = useCallback(async () => {
    const isRetry = Boolean(error || failed);
    logEvent(
      isRetry
        ? ANALYTICS_EVENT_NAMES.WEALTH_KYC_RETRY
        : ANALYTICS_EVENT_NAMES.WEALTH_KYC_CONTINUE,
      { is_retry: isRetry },
    );
    await guardedInitialize(true);
  }, [error, failed, guardedInitialize]);

  // `error` is a guard, not just a display: the status that sends us here is
  // sticky, so a resume that fails would be retried the moment `isPending`
  // settles, and again after that — a silent retry loop against a backend that
  // is already saying no. One attempt per landing; the CTA owns the next one.
  useEffect(() => {
    if (
      !screenFocused ||
      resolution !== 'resume' ||
      reconciling ||
      resuming.current ||
      init.isPending ||
      error
    ) {
      return;
    }
    resuming.current = true;
    void guardedInitialize(false).finally(() => {
      resuming.current = false;
    });
  }, [
    error,
    guardedInitialize,
    init.isPending,
    reconciling,
    resolution,
    screenFocused,
  ]);

  useEffect(() => {
    if (
      !screenFocused ||
      !hydrated ||
      session.errorCode !== 'SIGNATURE_UPLOADED' ||
      resuming.current ||
      init.isPending
    ) {
      return;
    }
    resuming.current = true;
    setSession({ errorCode: null });
    void guardedInitialize(false).finally(() => {
      resuming.current = false;
    });
  }, [
    guardedInitialize,
    hydrated,
    init.isPending,
    screenFocused,
    session.errorCode,
    setSession,
  ]);

  /**
   * The one authoritative read that every return from the provider gets.
   *
   * This screen cannot answer "does this user still need DigiLocker?" from
   * what it remembers — the memory is always a step behind core-server, which
   * writes the outcome across two callbacks. Asking once, before rendering a
   * decision, is what stops a finished user from being offered the whole run
   * again. Bounded and armed once per return, so it can never become a poll.
   */
  useEffect(() => {
    if (!screenFocused) {
      reconcileArmed.current = true;
      return;
    }
    if (
      !hydrated ||
      !session.awaitingExternalReturn ||
      !reconcileArmed.current ||
      reconciling
    ) {
      return;
    }
    reconcileArmed.current = false;
    const journeyCompleted = session.journeyCompleted;
    setReconciling(true);
    void recheckKycStatus({ queryClient, journeyCompleted })
      .then((last) => {
        if (!screenFocusedRef.current || !last) return;
        const next = resolveKycReturn({
          status: last.status,
          completedSteps: last.completedSteps,
          journeyCompleted,
        });
        if (next === 'complete') haptics.success();
        if (next === 'failed') haptics.error();
        pendingPolls.current = 0;
        pollFailures.current = 0;
        setSession({
          lastStatus: last.status,
          completedSteps: last.completedSteps,
          // Anything but `settling` is an answer, and an answer ends the wait.
          awaitingExternalReturn: next === 'settling',
          journeyCompleted: next === 'settling' && journeyCompleted,
        });
      })
      .catch((cause) => {
        logApiError(cause, {
          api: 'wealth/kyc/status',
          flow: FLOW,
          screen: 'kyc_authorize',
          action: 'recheck_on_return',
        });
      })
      .finally(() => setReconciling(false));
  }, [
    hydrated,
    queryClient,
    reconciling,
    screenFocused,
    screenFocusedRef,
    session.awaitingExternalReturn,
    session.journeyCompleted,
    setSession,
  ]);

  useEffect(() => {
    if (!screenFocused || !failureCopy) return;
    setSession({ awaitingExternalReturn: false, journeyCompleted: false });
  }, [failureCopy, screenFocused, setSession]);

  return {
    start,
    // The mounted parent sits behind the redirect/WebView route. It must not
    // drive that hidden screen's completion navigation until it owns focus.
    complete: screenFocused && complete,
    failed,
    digilockerDone,
    /** True while the return from the provider is still being reconciled. */
    verifying: reconciling,
    loading:
      !hydrated || evaluation.isLoading || init.isPending || identity.isPending,
    // Everything that is not a decision must read as progress, or the user is
    // offered a DigiLocker run they have already done. Each term here has
    // something actually driving it — the re-check, the status watch, the
    // resume effect. A `settling` status with no watch behind it is not listed:
    // it would spin forever with nothing left to move it.
    polling:
      screenFocused &&
      !surfacedError &&
      (reconciling || awaitingVerdict || resolution === 'resume'),
    error:
      surfacedError ??
      (evaluation.isError
        ? "We couldn't check your KYC requirements. Please retry."
        : undefined),
  };
}
