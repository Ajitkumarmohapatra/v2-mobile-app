import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { DigilockerAuthorizeScreen } from '@/components/app/wealth/kyc/digilocker/authorize-screen';
import { DigilockerProcessingScreen } from '@/components/app/wealth/kyc/digilocker/processing-screen';
import { DigilockerVerifiedScreen } from '@/components/app/wealth/kyc/digilocker/verified-screen';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page } from '@/components/ui-v2/page';
import { useDigilockerFlow } from '@/hooks/wealth/sip/digilocker';
import { useSipCreationBackNavigation } from '@/hooks/wealth/sip/useSipCreationBackNavigation';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { AppRoute, href } from '@/lib/routes';
import {
  isSipSetupResumeParam,
  SIP_SETUP_RESUME_PARAM,
} from '@/lib/wealth/sip-setup-back';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

const FLOW = 'wealth_kyc';

function DigilockerFlow() {
  const routeParams = useLocalSearchParams();
  const { investmentOrderId, route: sipRoute } = useSipInvestmentOrderRoute({
    fallbackToContext: true,
  });
  const flow = useDigilockerFlow(investmentOrderId);
  const [isAuthorised, setIsAuthorised] = useState(false);
  const hasNavigated = useRef(false);

  const sipBack = useSipCreationBackNavigation({
    investmentOrderId,
    lockWhileLoading: true,
    step: 'identityKyc',
  });

  const returnedFromConsent = isSipSetupResumeParam(
    routeParams[SIP_SETUP_RESUME_PARAM],
  );

  useEffect(() => {
    if (returnedFromConsent || !flow.complete || hasNavigated.current) return;
    const timer = setTimeout(() => {
      if (hasNavigated.current) return;
      hasNavigated.current = true;
      router.replace(sipRoute(AppRoute.SipConsent));
    }, 1200);
    return () => clearTimeout(timer);
  }, [flow.complete, returnedFromConsent, sipRoute]);

  function handleConsentContinue() {
    hasNavigated.current = true;
    router.replace(sipRoute(AppRoute.SipConsent));
  }

  function handleAuthorisationChange(isAuthorised: boolean) {
    setIsAuthorised(isAuthorised);
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_KYC_CONSENT_CHANGED, {
      is_authorised: isAuthorised,
    });
  }

  function handleKycContinue() {
    if (flow.blocked) {
      router.push(href(AppRoute.HelpCenter));
      return;
    }
    void flow.start();
  }

  let processingStage: 'redirecting' | 'verifying' | 'reviewing' =
    'redirecting';
  if (flow.reviewing) processingStage = 'reviewing';
  else if (flow.verifying || flow.digilockerDone) processingStage = 'verifying';

  let submitLabel = 'Continue to DigiLocker';
  if (flow.blocked) submitLabel = 'Contact support';
  else if (flow.error) submitLabel = 'Retry KYC';
  else if (flow.digilockerDone) submitLabel = 'Continue verification';

  if (flow.complete)
    return (
      <DigilockerVerifiedScreen
        approved={flow.kycVerified}
        onContinue={handleConsentContinue}
      />
    );
  if (flow.polling || (flow.loading && isAuthorised)) {
    return <DigilockerProcessingScreen stage={processingStage} />;
  }
  if (flow.loading) {
    return (
      <Page contentClassName="gap-6">
        <CardSkeleton height={5} />
        <CardSkeleton height={14} />
      </Page>
    );
  }

  return (
    <DigilockerAuthorizeScreen
      authorised={isAuthorised}
      blocked={flow.blocked}
      onBack={sipBack.onBack}
      error={flow.error}
      loading={flow.loading}

      submitLabel={submitLabel}
      onAuthorisedChange={handleAuthorisationChange}
      onContinue={handleKycContinue}
    />
  );
}

export default function DigilockerScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="digilocker">
      <DigilockerFlow />
    </ErrorBoundary>
  );
}
