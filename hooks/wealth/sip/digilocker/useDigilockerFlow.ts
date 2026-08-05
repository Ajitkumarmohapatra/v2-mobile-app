import { useCallback, useEffect, useRef, useState } from 'react';

import { router } from 'expo-router';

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
import { openSupportEmail } from '@/lib/support';
import {
  classifyAdditionalDetailFields,
  resolveAdditionalDetailsStage,
} from '@/lib/wealth/additional-details-flow';
import { getKycInitAction, getKycStatusOutcome } from '@/lib/wealth/kyc-flow';
import { sipInvestmentOrderRoute } from '@/lib/wealth/sip-navigation';
import { useWealthKycSessionStore } from '@/store/wealth';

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
  const evaluation = useWealthKycEvaluationQuery();
  const init = useInitWealthKycMutation();
  const identity = useStartWealthKycIdentityVerificationMutation();
  const session = useWealthKycSessionStore((state) => state.session);
  const hydrated = useWealthKycSessionStore((state) => state._hasHydrated);
  const setSession = useWealthKycSessionStore((state) => state.setKycSession);
  const resetSession = useWealthKycSessionStore(
    (state) => state.resetKycSession,
  );

  const [error, setError] = useState<string>();
  const pollFailures = useRef(0);
  const pendingPolls = useRef(0);
  const resuming = useRef(false);

  const statusOutcome = getKycStatusOutcome(session.lastStatus);
  const complete =
    evaluation.data?.kycNeeded === false || statusOutcome === 'success';
  const failed = statusOutcome === 'failure';

  const shouldPoll =
    hydrated &&
    session.awaitingExternalReturn &&
    !complete &&
    !failed &&
    !error;

  const status = useWealthKycStatusQuery({
    enabled: shouldPoll,
    refetchInterval: shouldPoll ? WEALTH_STATUS_POLL_MS : false,
  });

  useEffect(() => {
    if (!status.data) return;
    pollFailures.current = 0;
    if (getKycStatusOutcome(status.data.status) === 'pending') {
      pendingPolls.current += 1;
      if (pendingPolls.current >= MAX_PENDING_POLLS) {
        setSession({ awaitingExternalReturn: false });
        setError(
          'Your KYC is taking longer than expected. Retry to check again.',
        );
        haptics.error();
        return;
      }
    } else {
      pendingPolls.current = 0;
    }
    const outcome = getKycStatusOutcome(status.data.status);
    if (session.awaitingExternalReturn && outcome === 'success') {
      haptics.success();
    } else if (session.awaitingExternalReturn && outcome === 'failure') {
      haptics.error();
    }
    setSession({
      lastStatus: status.data.status,
      completedSteps: status.data.completedSteps,
      awaitingExternalReturn: outcome === 'pending',
    });
  }, [
    session.awaitingExternalReturn,
    setSession,
    status.data,
    status.dataUpdatedAt,
  ]);

  useEffect(() => {
    if (!status.error) return;
    pollFailures.current += 1;
    logApiError(status.error, {
      api: 'wealth/kyc/status',
      flow: FLOW,
      screen: 'kyc_status',
      action: 'poll_status',
      safePayload: { consecutive_failures: pollFailures.current },
    });
    if (pollFailures.current >= MAX_POLL_FAILURES) {
      setSession({ awaitingExternalReturn: false });
      setError("We couldn't confirm your KYC status. Please retry.");
      haptics.error();
    }
  }, [setSession, status.error]);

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
        sipInvestmentOrderRoute(
          stage === 'personal'
            ? AppRoute.WealthAdditionalDetails
            : AppRoute.WealthAdditionalDetailsCompliance,
          investmentOrderId,
        ),
      );
    },
    [investmentOrderId],
  );

  const applyInitResult = useCallback(
    async (result: InitWealthKycResponse, tactile: boolean) => {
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
        setSession({ awaitingExternalReturn: false });
        return;
      }
      if (action === 'details') {
        setSession({ awaitingExternalReturn: false });
        routeFromMissingFields(result.missingFields, tactile);
        return;
      }
      if (action === 'signature') {
        setSession({ awaitingExternalReturn: false });
        router.push(
          sipInvestmentOrderRoute(
            AppRoute.WealthKycSignature,
            investmentOrderId,
          ),
        );
        return;
      }
      if (action === 'redirect') {
        let redirectUrl = result.redirectUrl;
        if (!redirectUrl && result.nextStep === 'DIGILOCKER_REDIRECT') {
          const redirect = await identity.mutateAsync();
          redirectUrl = redirect.redirectUrl;
        }
        if (!redirectUrl || !redirectUrl.startsWith('https://')) {
          throw new Error('KYC redirect URL was unavailable');
        }
        setSession({
          redirectUrl,
          awaitingExternalReturn: true,
          lastStatus: null,
        });
        router.push(
          sipInvestmentOrderRoute(
            AppRoute.WealthKycDigilockerRedirect,
            investmentOrderId,
          ),
        );
        return;
      }
      setSession({ awaitingExternalReturn: true });
    },
    [identity, investmentOrderId, routeFromMissingFields, setSession],
  );

  const runInitialize = useCallback(
    async (fresh = false) => {
      if (evaluation.data?.kycNeeded === false) return;
      setError(undefined);
      pendingPolls.current = 0;
      pollFailures.current = 0;
      if (fresh) resetSession();
      try {
        const initialized = await init.mutateAsync();
        await applyInitResult(initialized, fresh);
      } catch (cause) {
        logApiError(cause, {
          api: 'wealth/kyc/initiation',
          flow: FLOW,
          screen: 'kyc_authorize',
          action: fresh ? 'start' : 'resume',
          safePayload: { is_fresh: fresh },
        });
        setSession({ awaitingExternalReturn: false });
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

  useEffect(() => {
    if (statusOutcome !== 'resume' || resuming.current || init.isPending) {
      return;
    }
    resuming.current = true;
    void guardedInitialize(false).finally(() => {
      resuming.current = false;
    });
  }, [guardedInitialize, init.isPending, statusOutcome]);

  useEffect(() => {
    if (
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
    session.errorCode,
    setSession,
  ]);

  useEffect(() => {
    if (!failed) return;
    const normalized = session.lastStatus?.toLowerCase();
    if (normalized === 'rejected' || normalized === 'expired') {
      setError(FAILURE_COPY[normalized]);
      setSession({ awaitingExternalReturn: false });
    }
  }, [failed, session.lastStatus, setSession]);

  return {
    start,
    complete,
    failed,
    loading:
      !hydrated || evaluation.isLoading || init.isPending || identity.isPending,
    polling: shouldPoll && (status.isFetching || !status.data),
    error:
      error ??
      (evaluation.isError
        ? "We couldn't check your KYC requirements. Please retry."
        : undefined),
    openHelp: () => {
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_KYC_HELP_OPENED);
      openSupportEmail({ flow: FLOW, screen: 'kyc_authorize' });
    },
  };
}
