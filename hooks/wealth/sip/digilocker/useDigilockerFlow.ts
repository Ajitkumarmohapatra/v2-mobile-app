import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { WEALTH_STATUS_POLL_MS } from '@/api/poll-intervals';
import {
  useInitWealthKycMutation,
  useWealthKycEvaluationQuery,
  useWealthKycStatusQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type {
  InitWealthKycResponse,
  WealthKycSnapshot,
} from '@/api/types/wealth';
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
import {
  isDigilockerDone,
  kycFailureCopy,
  resolveKycState,
  type KycState,
} from '@/lib/wealth/kyc-flow';
import { recheckKycStatus } from '@/lib/wealth/kyc-status-recheck';
import { sipOrderScopedRoute } from '@/lib/wealth/sip-navigation';
import {
  kycSessionSnapshot,
  useWealthKycSessionStore,
  type WealthKycSessionSnapshot,
} from '@/store/wealth';
import { useQueryClient } from '@tanstack/react-query';
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

const FLOW = 'wealth_kyc';
const MAX_POLL_FAILURES = 5;
/** Counted in polls, so it tracks the interval: ~2 minutes of waiting. */
const MAX_PENDING_POLLS = 30;

export function useDigilockerFlow(investmentOrderId: string) {
  const isScreenFocused = useIsFocused();
  const isScreenFocusedRef = useLatestRef(isScreenFocused);
  const kycEvaluation = useWealthKycEvaluationQuery({
    enabled: isScreenFocused,
  });
  const [snapshotReceivedAt, setSnapshotReceivedAt] = useState(0);
  const screenGeneration = useRef(0);
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);
  useEffect(
    () => () => {
      screenGeneration.current += 1;
    },
    [isScreenFocused, investmentOrderId],
  );
  const initializeKyc = useInitWealthKycMutation();
  const kycSession = useWealthKycSessionStore((state) => state.session);
  const isSessionHydrated = useWealthKycSessionStore(
    (state) => state._hasHydrated,
  );
  const updateKycSession = useWealthKycSessionStore(
    (state) => state.setKycSession,
  );
  const resetKycSession = useWealthKycSessionStore(
    (state) => state.resetKycSession,
  );

  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState<string>();

  const storeSnapshot = useCallback(
    (
      snapshot: WealthKycSnapshot,
      sessionUpdates: Partial<WealthKycSessionSnapshot> = {},
      updatedAt = Date.now(),
    ) => {
      setSnapshotReceivedAt(updatedAt);
      updateKycSession({
        alreadyDone: snapshot.alreadyDone,
        kycVerified: snapshot.kycVerified,
        reasonCode: snapshot.reasonCode,
        nextStep: snapshot.nextStep,
        completedSteps: snapshot.completedSteps,
        redirectUrl: snapshot.redirectUrl,
        missingFields: snapshot.missingFields,
        errorCode: snapshot.errorCode,
        message: snapshot.message,
        ...sessionUpdates,
      });
    },
    [updateKycSession],
  );
  const [isRecheckingStatus, setIsRecheckingStatus] = useState(false);
  const pollFailures = useRef(0);
  const pendingPolls = useRef(0);
  const isResuming = useRef(false);

  const shouldRecheckOnReturn = useRef(true);

  const sessionSnapshot = kycSessionSnapshot(kycSession);
  const kycState = resolveKycState(sessionSnapshot, {
    journeyCompleted: kycSession.journeyCompleted,
  });
  const hasFreshEvaluation =
    kycEvaluation.isFetchedAfterMount && !kycEvaluation.isError;
  const isEvaluationNewer =
    hasFreshEvaluation && kycEvaluation.dataUpdatedAt >= snapshotReceivedAt;
  const isComplete =
    isSessionHydrated &&
    hasFreshEvaluation &&
    !isRecheckingStatus &&
    (isEvaluationNewer
      ? kycEvaluation.data?.kycNeeded === false
      : kycState === 'complete');
  const hasFailed = !isComplete && kycState === 'failed';
  const isBlocked = !isComplete && kycState === 'blocked';
  const kycFailureMessage =
    hasFailed || isBlocked ? kycFailureCopy(sessionSnapshot) : undefined;

  useEffect(() => {
    if (
      !isEvaluationNewer ||
      kycEvaluation.data?.kycNeeded !== true ||
      !kycSession.alreadyDone
    )
      return;
    updateKycSession({
      alreadyDone: false,
      kycVerified: false,
      nextStep: null,
      completedSteps: null,
      redirectUrl: null,
      missingFields: [],
      errorCode: null,
      reasonCode: null,
      message: '',
      journeyCompleted: false,
      awaitingExternalReturn: false,
    });
  }, [
    isEvaluationNewer,
    kycEvaluation.data?.kycNeeded,
    kycSession.alreadyDone,
    updateKycSession,
  ]);

  const visibleError = kycFailureMessage ?? errorMessage;
  const hasCompletedDigilocker = isDigilockerDone(sessionSnapshot);

  const isAwaitingVerdict =
    isSessionHydrated &&
    kycSession.awaitingExternalReturn &&
    !kycSession.dismissedByUser &&
    !isComplete &&
    !hasFailed &&
    !isBlocked &&
    !errorMessage;

  const shouldPoll =
    isScreenFocused && isAwaitingVerdict && !isRecheckingStatus;

  const kycStatus = useWealthKycStatusQuery({
    enabled: shouldPoll,
    refetchInterval: shouldPoll ? WEALTH_STATUS_POLL_MS : false,
  });

  const navigateToMissingDetails = useCallback(
    (fields: readonly string[], shouldGiveFeedback: boolean) => {
      const classified = classifyAdditionalDetailFields(fields);
      const stage = resolveAdditionalDetailsStage(classified);
      if (stage === 'blocked' || stage === 'kyc') {
        setErrorMessage(
          'Some identity details need support before KYC can continue. Contact us for help.',
        );
        if (shouldGiveFeedback) haptics.error();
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

  const navigateToRequiredStep = useCallback(
    (snapshot: WealthKycSnapshot, nextKycState: KycState) => {
      if (!isScreenFocusedRef.current) return;
      if (nextKycState === 'signature') {
        router.push(
          sipOrderScopedRoute(AppRoute.WealthKycSignature, investmentOrderId),
        );
      } else if (nextKycState === 'details') {
        navigateToMissingDetails(snapshot.missingFields, false);
      }
    },
    [investmentOrderId, navigateToMissingDetails, isScreenFocusedRef],
  );

  useEffect(() => {
    if (
      !shouldPoll ||
      kycStatus.isFetching ||
      kycStatus.isError ||
      !kycStatus.data ||
      !kycStatus.isFetchedAfterMount
    )
      return;
    pollFailures.current = 0;
    const nextKycState = resolveKycState(kycStatus.data, {
      journeyCompleted: kycSession.journeyCompleted,
    });
    if (nextKycState === 'settling') {
      pendingPolls.current += 1;
      if (pendingPolls.current >= MAX_PENDING_POLLS) {
        updateKycSession({
          awaitingExternalReturn: false,
          journeyCompleted: false,
        });
        setErrorMessage(
          'Your KYC is taking longer than expected. Retry to check again.',
        );
        haptics.error();
        return;
      }
    } else {
      pendingPolls.current = 0;
    }
    if (kycSession.awaitingExternalReturn && nextKycState === 'complete') {
      haptics.success();
    } else if (
      kycSession.awaitingExternalReturn &&
      (nextKycState === 'failed' || nextKycState === 'blocked')
    ) {
      haptics.error();
    }
    storeSnapshot(
      kycStatus.data,
      {
        awaitingExternalReturn: nextKycState === 'settling',
        journeyCompleted:
          nextKycState === 'settling' && kycSession.journeyCompleted,
      },
      kycStatus.dataUpdatedAt,
    );
    navigateToRequiredStep(kycStatus.data, nextKycState);
  }, [
    navigateToRequiredStep,
    kycStatus.isFetching,
    kycStatus.isError,
    kycStatus.isFetchedAfterMount,
    storeSnapshot,
    kycSession.awaitingExternalReturn,
    kycSession.journeyCompleted,
    updateKycSession,
    shouldPoll,
    kycStatus.data,
    kycStatus.dataUpdatedAt,
  ]);

  useEffect(() => {
    if (!shouldPoll || !kycStatus.error) return;
    pollFailures.current += 1;
    logApiError(kycStatus.error, {
      api: 'wealth/kyc/status',
      flow: FLOW,
      screen: 'kyc_status',
      action: 'poll_status',
      safePayload: { consecutive_failures: pollFailures.current },
    });
    if (pollFailures.current >= MAX_POLL_FAILURES) {
      updateKycSession({
        awaitingExternalReturn: false,
        journeyCompleted: false,
      });
      setErrorMessage("We couldn't confirm your KYC status. Please retry.");
      haptics.error();
    }
  }, [updateKycSession, shouldPoll, kycStatus.error]);

  const applyInitializationResponse = useCallback(
    (snapshot: InitWealthKycResponse, shouldGiveFeedback: boolean) => {
      if (!isScreenFocusedRef.current) return;
      const nextKycState = resolveKycState(snapshot);
      const shouldWaitForStatus =
        nextKycState === 'settling' ||
        nextKycState === 'redirect' ||
        nextKycState === 'restart';
      storeSnapshot(snapshot, {
        awaitingExternalReturn: shouldWaitForStatus,
        journeyCompleted: false,
      });

      if (nextKycState === 'failed' || nextKycState === 'blocked') {
        if (shouldGiveFeedback) haptics.error();
        return;
      }
      if (nextKycState === 'details') {
        navigateToMissingDetails(snapshot.missingFields, shouldGiveFeedback);
        return;
      }
      if (nextKycState === 'signature') {
        router.push(
          sipOrderScopedRoute(AppRoute.WealthKycSignature, investmentOrderId),
        );
        return;
      }
      if (nextKycState === 'redirect') {
        shouldRecheckOnReturn.current = false;
        router.push(
          sipOrderScopedRoute(
            AppRoute.WealthKycDigilockerRedirect,
            investmentOrderId,
          ),
        );
      }
    },
    [
      investmentOrderId,
      storeSnapshot,
      navigateToMissingDetails,
      isScreenFocusedRef,
    ],
  );

  const initializeSession = useCallback(
    async (shouldResetSession = false) => {
      if (!isScreenFocusedRef.current) return;
      const requestGeneration = screenGeneration.current;
      if (isEvaluationNewer && kycEvaluation.data?.kycNeeded === false) return;
      setErrorMessage(undefined);
      pendingPolls.current = 0;
      pollFailures.current = 0;
      if (shouldResetSession) resetKycSession();
      try {
        const initializedSnapshot = await initializeKyc.mutateAsync();
        if (
          !isScreenFocusedRef.current ||
          screenGeneration.current !== requestGeneration
        )
          return;
        applyInitializationResponse(initializedSnapshot, shouldResetSession);
      } catch (cause) {
        if (
          !isScreenFocusedRef.current ||
          screenGeneration.current !== requestGeneration
        )
          return;
        logApiError(cause, {
          api: 'wealth/kyc/initiation',
          flow: FLOW,
          screen: 'kyc_authorize',
          action: shouldResetSession ? 'start' : 'resume',
          safePayload: { is_fresh: shouldResetSession },
        });
        updateKycSession({
          awaitingExternalReturn: false,
          journeyCompleted: false,
        });
        setErrorMessage(
          errorCopy(cause, {
            api: 'wealth/kyc/initiation',
            fallback: "We couldn't continue KYC. Please retry.",
          }),
        );
        if (shouldResetSession) haptics.error();
      }
    },
    [
      applyInitializationResponse,
      isEvaluationNewer,
      kycEvaluation.data?.kycNeeded,
      initializeKyc,
      resetKycSession,
      isScreenFocusedRef,
      updateKycSession,
    ],
  );

  const initializeSessionOnce = useSubmitGuard(initializeSession);
  const handleContinue = useCallback(async () => {
    const isRetry = Boolean(errorMessage || hasFailed);
    logEvent(
      isRetry
        ? ANALYTICS_EVENT_NAMES.WEALTH_KYC_RETRY
        : ANALYTICS_EVENT_NAMES.WEALTH_KYC_CONTINUE,
      { is_retry: isRetry },
    );
    await initializeSessionOnce(true);
  }, [errorMessage, hasFailed, initializeSessionOnce]);

  useEffect(() => {
    if (
      !isScreenFocused ||
      kycState !== 'redirect' ||
      !isSessionHydrated ||
      !hasFreshEvaluation ||
      isComplete ||
      kycSession.dismissedByUser ||
      (kycSession.awaitingExternalReturn && shouldRecheckOnReturn.current) ||
      isRecheckingStatus ||
      isResuming.current ||
      initializeKyc.isPending ||
      errorMessage
    ) {
      return;
    }
    isResuming.current = true;
    void initializeSessionOnce(false).finally(() => {
      isResuming.current = false;
    });
  }, [
    errorMessage,
    isSessionHydrated,
    hasFreshEvaluation,
    isComplete,
    kycSession.dismissedByUser,
    kycSession.awaitingExternalReturn,
    initializeSessionOnce,
    initializeKyc.isPending,
    isRecheckingStatus,
    kycState,
    isScreenFocused,
  ]);

  useEffect(() => {
    if (
      !isScreenFocused ||
      !isSessionHydrated ||
      !kycSession.signatureJustUploaded ||
      isResuming.current ||
      initializeKyc.isPending
    ) {
      return;
    }
    isResuming.current = true;
    updateKycSession({ signatureJustUploaded: false, dismissedByUser: false });
    void initializeSessionOnce(false).finally(() => {
      isResuming.current = false;
    });
  }, [
    initializeSessionOnce,
    isSessionHydrated,
    initializeKyc.isPending,
    isScreenFocused,
    kycSession.signatureJustUploaded,
    updateKycSession,
  ]);

  useEffect(() => {
    if (!isScreenFocused) {
      shouldRecheckOnReturn.current = true;
      return;
    }
    if (
      !isSessionHydrated ||
      !kycSession.awaitingExternalReturn ||
      !shouldRecheckOnReturn.current ||
      isRecheckingStatus
    ) {
      return;
    }
    shouldRecheckOnReturn.current = false;
    const journeyCompleted = kycSession.journeyCompleted;
    const requestGeneration = screenGeneration.current;
    setIsRecheckingStatus(true);
    void recheckKycStatus({
      queryClient,
      journeyCompleted,
      isCurrent: () =>
        screenGeneration.current === requestGeneration &&
        isScreenFocusedRef.current,
    })
      .then((reading) => {
        if (
          !isScreenFocusedRef.current ||
          screenGeneration.current !== requestGeneration ||
          !reading
        )
          return;
        const { snapshot: latestSnapshot, updatedAt } = reading;
        const nextKycState = resolveKycState(latestSnapshot, {
          journeyCompleted,
        });
        if (nextKycState === 'complete') haptics.success();
        if (nextKycState === 'failed' || nextKycState === 'blocked')
          haptics.error();
        pendingPolls.current = 0;
        pollFailures.current = 0;
        storeSnapshot(
          latestSnapshot,
          {
            awaitingExternalReturn: nextKycState === 'settling',
            journeyCompleted: nextKycState === 'settling' && journeyCompleted,
          },
          updatedAt,
        );
        navigateToRequiredStep(latestSnapshot, nextKycState);
      })
      .catch((cause) => {
        logApiError(cause, {
          api: 'wealth/kyc/status',
          flow: FLOW,
          screen: 'kyc_authorize',
          action: 'recheck_on_return',
        });
      })
      .finally(() => {
        if (isMounted.current) setIsRecheckingStatus(false);
      });
  }, [
    navigateToRequiredStep,
    isSessionHydrated,
    queryClient,
    isRecheckingStatus,
    storeSnapshot,
    isScreenFocused,
    isScreenFocusedRef,
    kycSession.awaitingExternalReturn,
    kycSession.journeyCompleted,
  ]);

  useEffect(() => {
    if (!isScreenFocused || !kycFailureMessage) return;
    updateKycSession({
      awaitingExternalReturn: false,
      journeyCompleted: false,
    });
  }, [kycFailureMessage, isScreenFocused, updateKycSession]);

  return {
    start: handleContinue,

    complete: isScreenFocused && isComplete,
    failed: hasFailed,
    blocked: isBlocked,
    kycVerified:
      (isEvaluationNewer ? kycEvaluation.data?.kycVerified : undefined) ??
      (isComplete && kycSession.alreadyDone && kycSession.kycVerified),

    reviewing:
      kycState === 'settling' && kycSession.nextStep === 'KYC_UNDER_REVIEW',
    digilockerDone: hasCompletedDigilocker,

    verifying: isRecheckingStatus,
    loading:
      !isSessionHydrated ||
      (!hasFreshEvaluation && !kycEvaluation.isError) ||
      initializeKyc.isPending,

    polling:
      isScreenFocused &&
      !visibleError &&
      (isRecheckingStatus ||
        isAwaitingVerdict ||
        (kycState === 'redirect' &&
          !kycSession.dismissedByUser &&
          !isComplete &&
          !kycEvaluation.isError)),
    error:
      visibleError ??
      (kycEvaluation.isError
        ? "We couldn't check your KYC requirements. Please retry."
        : undefined),
  };
}
