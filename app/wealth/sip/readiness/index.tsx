import { FeedbackState, IconButton } from '@/components/app/_shared';
import { PanVerificationDowntimeScreen } from '@/components/app/wealth/pan-verification-downtime-screen';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, PageHeader } from '@/components/ui-v2/page';
import {
  useWealthReadinessGate,
  type WealthReadinessNext,
} from '@/hooks/wealth/sip/readiness';
import { useSipCreationBackNavigation } from '@/hooks/wealth/sip/useSipCreationBackNavigation';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { FAQPage } from '@/lib/faq';
import { AppRoute, href } from '@/lib/routes';
import { openSupportEmail } from '@/lib/support';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';

const FLOW = 'wealth_readiness';

const READINESS_ROUTES: Record<WealthReadinessNext, AppRoute> = {
  address: AppRoute.WealthAdditionalDetailsAddress,
  personal: AppRoute.WealthAdditionalDetails,
  compliance: AppRoute.WealthAdditionalDetailsCompliance,
  kyc: AppRoute.WealthKycDigilocker,
  consent: AppRoute.SipConsent,
};

function ReadinessGate() {
  const {
    investmentOrderId,
    missingOrderId,
    route: sipRoute,
  } = useSipInvestmentOrderRoute();
  const gate = useWealthReadinessGate({
    enabled: !missingOrderId,
    resolveNext: true,
  });
  const redirected = useRef(false);
  const sipBack = useSipCreationBackNavigation({
    investmentOrderId,
    lockWhileLoading: true,
    step: 'readiness',
  });

  useEffect(() => {
    if (redirected.current) return;

    if (gate.status === 'blocked') {
      redirected.current = true;
      router.replace(
        gate.blockedReason === 'session'
          ? href(AppRoute.SignupVerifyMobile)
          : sipRoute(AppRoute.SignupPanDetails),
      );
      return;
    }

    if (gate.status !== 'ready' || !gate.next) return;
    redirected.current = true;
    router.replace(sipRoute(READINESS_ROUTES[gate.next]));
  }, [gate.blockedReason, gate.next, gate.status, sipRoute]);

  if (missingOrderId) return <SipOrderMissingState />;

  if (gate.status === 'downtime') {
    return (
      <PanVerificationDowntimeScreen
        header={
          <PageHeader
            faqPage={FAQPage.SIP_READINESS}
            pageName="Almost there"
            leftContent={<IconButton variant="back" onPress={sipBack.onBack} />}
          />
        }
        retrying={gate.retrying}
        onContactSupport={() =>
          openSupportEmail({
            flow: FLOW,
            screen: 'sip_readiness_downtime',
          })
        }
        onRetry={gate.retry}
      />
    );
  }

  if (gate.status === 'error') {
    return (
      <Page contentClassName="gap-6">
        <PageHeader
          faqPage={FAQPage.SIP_READINESS}
          pageName="Almost there"
          leftContent={<IconButton variant="back" onPress={sipBack.onBack} />}
        />
        <FeedbackState
          actionLabel="Retry"
          description={gate.message}
          title={gate.title ?? "Couldn't verify your details"}
          tone="error"
          loading={gate.retrying}
          onAction={gate.retrying ? undefined : gate.retry}
        />
      </Page>
    );
  }

  return (
    <Page contentClassName="gap-6">
      <CardSkeleton height={5} />
      <CardSkeleton height={12} />
    </Page>
  );
}

export default function ReadinessGateScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="sip_readiness">
      <ReadinessGate />
    </ErrorBoundary>
  );
}
