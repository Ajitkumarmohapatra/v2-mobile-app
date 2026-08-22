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
import { AppRoute } from '@/lib/routes';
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
  const [authorised, setAuthorised] = useState(false);
  const navigated = useRef(false);
  // Mounted above every early return below. Registered on the authorize view
  // alone, the hardware-back guard vanished while KYC was loading, polling or
  // showing its verified state — and a back press there escaped the lock.
  const sipBack = useSipCreationBackNavigation({
    investmentOrderId,
    lockWhileLoading: true,
    step: 'identityKyc',
  });

  /**
   * Advance on a fresh completion only.
   *
   * Consent's Back leads here, and a user arriving that way arrives with KYC
   * already complete — so without the marker this hand-off fires again the
   * moment they land and Back does nothing at all. They asked to be on this
   * screen; the verified card's own CTA is how they go forward again.
   */
  const returnedFromConsent = isSipSetupResumeParam(
    routeParams[SIP_SETUP_RESUME_PARAM] as string | string[] | undefined,
  );

  useEffect(() => {
    if (returnedFromConsent || !flow.complete || navigated.current) return;
    const timer = setTimeout(() => {
      if (navigated.current) return;
      navigated.current = true;
      router.replace(sipRoute(AppRoute.SipConsent));
    }, 1200);
    return () => clearTimeout(timer);
  }, [flow.complete, returnedFromConsent, sipRoute]);

  if (flow.complete) return <DigilockerVerifiedScreen />;
  if (flow.polling || (flow.loading && authorised)) {
    // Coming back from the provider is a different moment from being sent to
    // it, and must not borrow its copy.
    return (
      <DigilockerProcessingScreen
        stage={
          flow.verifying || flow.digilockerDone ? 'verifying' : 'redirecting'
        }
      />
    );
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
      authorised={authorised}
      onBack={sipBack.onBack}
      error={flow.error}
      loading={flow.loading}
      // Backend says DigiLocker is already behind this user, so the only thing
      // left is e-sign. Offering "Continue to DigiLocker" here reads as being
      // asked to do the whole thing twice.
      submitLabel={
        flow.error
          ? 'Retry KYC'
          : flow.digilockerDone
            ? 'Continue verification'
            : 'Continue to DigiLocker'
      }
      onAuthorisedChange={(value) => {
        setAuthorised(value);
        logEvent(ANALYTICS_EVENT_NAMES.WEALTH_KYC_CONSENT_CHANGED, {
          is_authorised: value,
        });
      }}
      onContinue={() => void flow.start()}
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
