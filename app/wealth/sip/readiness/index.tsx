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

/** Where each gate answer sends the user. All order-scoped. */
const NEXT_ROUTES: Record<WealthReadinessNext, AppRoute> = {
  address: AppRoute.WealthAdditionalDetailsAddress,
  personal: AppRoute.WealthAdditionalDetails,
  compliance: AppRoute.WealthAdditionalDetailsCompliance,
  kyc: AppRoute.WealthKycDigilocker,
  consent: AppRoute.SipConsent,
};

/**
 * App screen — investor-readiness gate.
 *
 * A pass-through with no controls of its own: it runs
 * `POST /wealth/pre-verification` once and then hands off to KYC or consent.
 * The user sees a skeleton for the second or two it takes, and a retry card if
 * it fails.
 *
 * It exists because that request is the only thing that re-enters core-server's
 * FP onboarding chain after the user's profile is complete — see
 * {@link useWealthReadinessGate}. Every post-mandate path is routed through
 * here by `resolvePostMandateRoute`, so there is exactly one place that has to
 * be right.
 */
function ReadinessGate() {
  /**
   * No setup-context fallback here, deliberately.
   *
   * This screen advances on its own — it runs `POST /wealth/pre-verification`
   * and then replaces the route with whatever the gate answers — so an id it
   * recovered rather than one it was handed would be a navigation the user
   * never asked for. Every real caller (`resolvePostMandateRoute`, the
   * additional-details steps, `continueSip`) routes through `sipRoute(...)` and
   * carries the order, so there is nothing to recover; what a fallback would
   * add is a deep link that pushes a user into a SIP's remaining steps.
   */
  const {
    investmentOrderId,
    missingOrderId,
    route: sipRoute,
  } = useSipInvestmentOrderRoute();
  const gate = useWealthReadinessGate({
    enabled: !missingOrderId,
    resolveNext: true,
  });
  const navigated = useRef(false);
  // Entered with `replace`, so a pop would go past the whole SIP flow. Back
  // belongs on this order's own details page once it is locked, and on the step
  // behind this one while it is not.
  const sipBack = useSipCreationBackNavigation({
    investmentOrderId,
    lockWhileLoading: true,
    step: 'readiness',
  });

  useEffect(() => {
    if (navigated.current) return;

    if (gate.status === 'blocked') {
      navigated.current = true;
      router.replace(
        gate.blockedReason === 'session'
          ? href(AppRoute.SignupVerifyMobile)
          : sipRoute(AppRoute.SignupPanDetails),
      );
      return;
    }

    // Only a resolved next step may navigate. `ready` with no answer means the
    // gate reads are still settling.
    if (gate.status !== 'ready' || !gate.next) return;
    navigated.current = true;
    router.replace(sipRoute(NEXT_ROUTES[gate.next]));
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
