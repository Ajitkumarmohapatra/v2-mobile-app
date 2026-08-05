import { InvestmentOtpScreen } from '@/components/app/wealth/sip/consent/otp-screen';
import { InvestmentSuccessScreen } from '@/components/app/wealth/sip/consent/success-screen';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page } from '@/components/ui-v2/page';
import { useScreenBackHandler } from '@/hooks/shared';
import { useSipConsentOtp } from '@/hooks/wealth/sip/invest/confirm';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { returnToScreen } from '@/lib/navigation/back-routing';
import { AppRoute, href } from '@/lib/routes';
import { sipLockedBackHref } from '@/lib/wealth/sip-back-routing';
import { useCallback } from 'react';

const FLOW = 'wealth_sip_consent';

function ConfirmInvestment() {
  const sipOrder = useSipInvestmentOrderRoute();
  const flow = useSipConsentOtp(sipOrder.investmentOrderId);

  const missingOrder = sipOrder.missingOrderId;
  // Sending the consent OTP before the entry field is ready.
  const sending =
    !missingOrder && !flow.success && !flow.requestId && flow.loading;
  const investmentOrderId = sipOrder.investmentOrderId;

  const toDashboard = useCallback(
    () => returnToScreen(href(AppRoute.Home)),
    [],
  );
  const toOrder = useCallback(
    () => returnToScreen(sipLockedBackHref(investmentOrderId)),
    [investmentOrderId],
  );
  // The OTP and success views each own a back control and register it
  // themselves — leave those states alone, or this would answer first and
  // swallow the press. These two in-between states have no control to match,
  // so the route names their destination rather than leaving back to the OS.
  useScreenBackHandler(
    missingOrder ? toDashboard : sending ? toOrder : undefined,
  );

  if (missingOrder) return <SipOrderMissingState />;
  if (flow.success)
    return (
      <InvestmentSuccessScreen investmentOrderId={sipOrder.investmentOrderId} />
    );
  if (sending)
    return (
      <Page contentClassName="gap-4">
        <CardSkeleton height={5} />
        <CardSkeleton height={12} />
      </Page>
    );
  return (
    <InvestmentOtpScreen
      otp={flow.otp}
      onOtpChange={flow.setOtp}
      canVerify={flow.canVerify}
      onVerify={() => void flow.submit()}
      onResend={() => void flow.resend()}
      canResend={flow.canResend}
      secondsRemaining={flow.seconds}
      loading={flow.loading}
      error={flow.error}
      errorNonce={flow.errorNonce}
      locked={flow.locked}
      mobileDisplay={flow.maskedMobile}
      investmentOrderId={sipOrder.investmentOrderId}
    />
  );
}

export default function ConfirmInvestmentScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="sip_otp">
      <ConfirmInvestment />
    </ErrorBoundary>
  );
}
