import { InvestmentOtpScreen } from '@/components/app/wealth/sip/consent/otp-screen';
import { InvestmentSuccessScreen } from '@/components/app/wealth/sip/consent/success-screen';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page } from '@/components/ui-v2/page';
import { useSipConsentOtp } from '@/hooks/wealth/sip/invest/confirm';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';

const FLOW = 'wealth_sip_consent';

function ConfirmInvestment() {
  const sipOrder = useSipInvestmentOrderRoute();
  const flow = useSipConsentOtp(sipOrder.investmentOrderId);
  if (sipOrder.missingOrderId) return <SipOrderMissingState />;
  if (flow.success)
    return (
      <InvestmentSuccessScreen investmentOrderId={sipOrder.investmentOrderId} />
    );
  // Sending the consent OTP before the entry field is ready.
  if (!flow.requestId && flow.loading)
    return (
      <Page contentClassName="gap-space-16">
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
