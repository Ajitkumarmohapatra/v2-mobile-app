import {
  useInitWealthKycMutation,
  useStartWealthKycIdentityVerificationMutation,
  useWealthKycEvaluationQuery,
  useWealthKycStatusQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { logApiError } from '@/lib/observability';
import { useWealthKycSessionStore } from '@/store/wealth';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';

export function useDigilockerFlow() {
  const evaluation = useWealthKycEvaluationQuery();
  const init = useInitWealthKycMutation();
  const identity = useStartWealthKycIdentityVerificationMutation();
  const setSession = useWealthKycSessionStore((s) => s.setKycSession);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState<string>();
  const status = useWealthKycStatusQuery({
    enabled: started,
    refetchInterval: 2500,
  });
  const normalizedStatus = status.data?.status?.toLowerCase();
  const complete =
    evaluation.data?.kycNeeded === false ||
    normalizedStatus === 'successful' ||
    normalizedStatus === 'submitted';

  useEffect(() => {
    if (status.data)
      setSession({
        lastStatus: status.data.status,
        completedSteps: status.data.completedSteps,
      });
    if (status.error)
      logApiError(status.error, {
        api: 'wealth/kyc/status',
        flow: 'wealth_kyc',
        screen: 'digilocker',
        action: 'poll_status',
        safePayload: {},
      });
  }, [setSession, status.data, status.error]);

  async function start() {
    setError(undefined);
    try {
      if (evaluation.data?.kycNeeded === false) return;
      const initialized = await init.mutateAsync();
      setSession({
        nextStep: initialized.nextStep,
        completedSteps: initialized.completedSteps,
        redirectUrl: initialized.redirectUrl,
        missingFields: initialized.missingFields,
        errorCode: initialized.errorCode,
        alreadyDone: initialized.alreadyDone,
      });
      if (initialized.alreadyDone || initialized.nextStep === 'NONE') {
        setStarted(true);
        return;
      }
      if (initialized.nextStep !== 'DIGILOCKER_REDIRECT')
        throw new Error(`KYC step ${initialized.nextStep} needs additional UI`);
      const redirect = initialized.redirectUrl
        ? initialized
        : await identity.mutateAsync();
      if (!redirect.redirectUrl)
        throw new Error('Missing DigiLocker redirect URL');
      setSession({
        redirectUrl: redirect.redirectUrl,
        awaitingExternalReturn: true,
      });
      setStarted(true);
      await WebBrowser.openBrowserAsync(redirect.redirectUrl);
      await status.refetch();
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/kyc/initiation',
        flow: 'wealth_kyc',
        screen: 'digilocker',
        action: 'start_or_resume',
        safePayload: {},
      });
      setError(
        cause instanceof Error && cause.message.includes('needs additional UI')
          ? 'Your KYC needs an additional verification step. Please contact support.'
          : "We couldn't start DigiLocker verification. Please retry.",
      );
    }
  }
  return {
    start,
    complete,
    loading: evaluation.isLoading || init.isPending || identity.isPending,
    polling: started && status.isFetching && !complete,
    error:
      error ??
      (evaluation.isError ? "We couldn't check your KYC status." : undefined),
    retry: evaluation.refetch,
  };
}
