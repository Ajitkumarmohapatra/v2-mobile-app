import { WEALTH_KYC_REDIRECT_POLL_MS } from '@/api/poll-intervals';
import { useWealthKycStatusQuery } from '@/api/queries/wealth/useWealthQueries';
import { returnToScreen } from '@/lib/navigation/back-routing';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import { hasKycRedirectUrl, isKycJourneyTerminal } from '@/lib/wealth/kyc-flow';
import { sipOrderScopedRoute } from '@/lib/wealth/sip-navigation';
import { useWealthKycSessionStore } from '@/store/wealth';
import { useCallback, useEffect, useRef, useState } from 'react';

const FLOW = 'wealth_kyc';
const MAX_STATUS_FAILURES = 5;

export function useKycRedirectFlow(investmentOrderId: string) {
  const kycSession = useWealthKycSessionStore((state) => state.session);
  const isSessionHydrated = useWealthKycSessionStore(
    (state) => state._hasHydrated,
  );
  const updateKycSession = useWealthKycSessionStore(
    (state) => state.setKycSession,
  );
  const hasExited = useRef(false);
  const consecutiveFailures = useRef(0);
  const [statusError, setStatusError] = useState<string>();

  const redirectUrl = kycSession.redirectUrl;
  const hasValidRedirectUrl = hasKycRedirectUrl(redirectUrl);

  const kycStatus = useWealthKycStatusQuery({
    enabled: isSessionHydrated && hasValidRedirectUrl,
    refetchInterval:
      isSessionHydrated && hasValidRedirectUrl
        ? WEALTH_KYC_REDIRECT_POLL_MS
        : false,
  });

  const exitToDigilocker = useCallback(() => {
    returnToScreen(
      investmentOrderId
        ? sipOrderScopedRoute(AppRoute.WealthKycDigilocker, investmentOrderId)
        : href(AppRoute.WealthKycDigilocker),
    );
  }, [investmentOrderId]);

  const handleProviderReturn = useCallback(
    (returnParams?: Record<string, string>) => {
      if (hasExited.current) return;
      hasExited.current = true;
      updateKycSession({
        awaitingExternalReturn: true,
        journeyCompleted: returnParams?.stage === 'esign',
        dismissedByUser: false,
      });
      exitToDigilocker();
    },
    [exitToDigilocker, updateKycSession],
  );

  const handleDismiss = useCallback(() => {
    if (hasExited.current) return;
    hasExited.current = true;
    updateKycSession({
      awaitingExternalReturn: true,
      journeyCompleted: false,
      dismissedByUser: true,
    });
    exitToDigilocker();
  }, [exitToDigilocker, updateKycSession]);

  useEffect(() => {
    if (
      hasExited.current ||
      kycStatus.isError ||
      kycStatus.isFetching ||
      !kycStatus.data ||
      !kycStatus.isFetchedAfterMount
    )
      return;
    consecutiveFailures.current = 0;
    setStatusError(undefined);
    updateKycSession({
      nextStep: kycStatus.data.nextStep,
      completedSteps: kycStatus.data.completedSteps,
      alreadyDone: kycStatus.data.alreadyDone,
      kycVerified: kycStatus.data.kycVerified,
      reasonCode: kycStatus.data.reasonCode,
      missingFields: kycStatus.data.missingFields,
      message: kycStatus.data.message,
      errorCode: kycStatus.data.errorCode,
    });

    if (isKycJourneyTerminal(kycStatus.data)) handleProviderReturn();
  }, [
    handleProviderReturn,
    updateKycSession,
    kycStatus.data,
    kycStatus.isError,
    kycStatus.isFetching,
    kycStatus.isFetchedAfterMount,
  ]);

  useEffect(() => {
    if (!kycStatus.error) return;
    consecutiveFailures.current += 1;
    logApiError(kycStatus.error, {
      api: 'wealth/kyc/status',
      flow: FLOW,
      screen: 'kyc_redirect',
      action: 'poll_status',
      safePayload: { consecutive_failures: consecutiveFailures.current },
    });
    if (consecutiveFailures.current >= MAX_STATUS_FAILURES) {
      setStatusError(
        "We couldn't refresh your KYC status. Close this page and retry.",
      );
    }
  }, [kycStatus.error]);

  return {
    url: hasValidRedirectUrl ? redirectUrl : null,
    title:
      kycSession.nextStep === 'ESIGN_REDIRECT'
        ? 'Complete e-sign'
        : 'DigiLocker',
    finish: handleProviderReturn,
    cancel: handleDismiss,
    statusError,
  };
}
