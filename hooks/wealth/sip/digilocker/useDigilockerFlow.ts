import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect } from 'react';

import {
  useInitWealthKycMutation,
  useStartWealthKycIdentityVerificationMutation,
  useWealthKycEvaluationQuery,
  useWealthKycStatusQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { logApiError } from '@/lib/observability';
import { useWealthKycSessionStore } from '@/store/wealth';

const FLOW = 'wealth_kyc';

const SUCCESS_STATUSES = new Set(['successful', 'submitted']);
const FAILURE_STATUSES = new Set(['rejected', 'expired']);

const FAILURE_COPY: Record<string, string> = {
  rejected:
    'Your KYC was rejected. Please restart DigiLocker verification, or contact support.',
  expired: 'The DigiLocker session expired. Please restart the verification.',
};

export function useDigilockerFlow() {
  const evaluation = useWealthKycEvaluationQuery();
  const init = useInitWealthKycMutation();
  const identity = useStartWealthKycIdentityVerificationMutation();
  const session = useWealthKycSessionStore((s) => s.session);
  const setSession = useWealthKycSessionStore((s) => s.setKycSession);
  const resetSession = useWealthKycSessionStore((s) => s.resetKycSession);

  const lastStatus = session.lastStatus?.toLowerCase() ?? null;
  const succeeded =
    evaluation.data?.kycNeeded === false ||
    (lastStatus != null && SUCCESS_STATUSES.has(lastStatus));
  const failed = lastStatus != null && FAILURE_STATUSES.has(lastStatus);
  const terminal = succeeded || failed;

  // Resume polling from the persisted session — surviving the DigiLocker
  // hand-off and app restarts. Local state can't: returning to the screen would
  // drop it and silently stop polling on an in-flight verification.
  const shouldPoll = session.awaitingExternalReturn && !terminal;

  const status = useWealthKycStatusQuery({
    enabled: shouldPoll,
    refetchInterval: shouldPoll ? 2500 : false,
  });

  useEffect(() => {
    if (status.data) {
      setSession({
        lastStatus: status.data.status,
        completedSteps: status.data.completedSteps,
      });
    }
  }, [setSession, status.data]);

  useEffect(() => {
    if (!status.error) return;
    logApiError(status.error, {
      api: 'wealth/kyc/status',
      flow: FLOW,
      screen: 'digilocker',
      action: 'poll_status',
      safePayload: {},
    });
  }, [status.error]);

  const start = useCallback(async () => {
    if (evaluation.data?.kycNeeded === false) return;
    resetSession();
    try {
      const initialized = await init.mutateAsync();
      setSession({
        nextStep: initialized.nextStep,
        completedSteps: initialized.completedSteps,
        redirectUrl: initialized.redirectUrl,
        missingFields: initialized.missingFields,
        errorCode: initialized.errorCode,
        alreadyDone: initialized.alreadyDone,
      });

      // Already done, or no interactive step needed — poll for confirmation.
      if (initialized.alreadyDone || initialized.nextStep === 'NONE') {
        setSession({ awaitingExternalReturn: true });
        return;
      }
      if (initialized.nextStep !== 'DIGILOCKER_REDIRECT') {
        throw new Error(`KYC step ${initialized.nextStep} needs additional UI`);
      }

      const redirect = initialized.redirectUrl
        ? initialized
        : await identity.mutateAsync();
      if (!redirect.redirectUrl) {
        throw new Error('DigiLocker redirect URL was missing');
      }

      setSession({
        redirectUrl: redirect.redirectUrl,
        awaitingExternalReturn: true,
      });
      // Closing the DigiLocker page proves nothing — the poll above decides.
      await WebBrowser.openBrowserAsync(redirect.redirectUrl);
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/kyc/initiation',
        flow: FLOW,
        screen: 'digilocker',
        action: 'start_or_resume',
        safePayload: {},
      });
      resetSession();
      setSession({
        errorCode:
          cause instanceof Error &&
          cause.message.includes('needs additional UI')
            ? 'NEEDS_ADDITIONAL_UI'
            : 'START_FAILED',
      });
    }
  }, [evaluation.data?.kycNeeded, identity, init, resetSession, setSession]);

  const startError =
    session.errorCode === 'NEEDS_ADDITIONAL_UI'
      ? 'Your KYC needs an additional verification step. Please contact support.'
      : session.errorCode === 'START_FAILED'
        ? "We couldn't start DigiLocker verification. Please retry."
        : undefined;

  const error =
    startError ??
    (failed
      ? (FAILURE_COPY[lastStatus!] ?? 'KYC verification failed.')
      : undefined) ??
    (evaluation.isError ? "We couldn't check your KYC status." : undefined);

  return {
    start,
    complete: succeeded,
    failed,
    loading: evaluation.isLoading || init.isPending || identity.isPending,
    polling: shouldPoll && (status.isFetching || !status.data),
    error,
    retry: useCallback(async () => {
      resetSession();
      await evaluation.refetch();
    }, [evaluation, resetSession]),
  };
}
