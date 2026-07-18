import { CardSkeleton } from '@/components/ui-v2/card';
import { Page } from '@/components/ui-v2/page';
import { useSipConsentOtp } from '@/hooks/wealth/sip/invest/confirm';
import { InvestmentOtpScreen } from './_screens/otp-screen';
import { InvestmentSuccessScreen } from './_screens/success-screen';

export default function ConfirmInvestmentScreen() {
  const flow = useSipConsentOtp();
  if (flow.success) return <InvestmentSuccessScreen />;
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
      secondsRemaining={flow.seconds}
      loading={flow.loading}
      error={flow.error}
      mobileDisplay={flow.maskedMobile}
    />
  );
}
