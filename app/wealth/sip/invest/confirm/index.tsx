import { Page } from '@/components/ui-v2/page';
import { useSipConsentOtp } from '@/hooks/wealth/sip/invest/confirm';
import { View } from 'react-native';
import { InvestmentOtpScreen } from './_screens/otp-screen';
import { InvestmentSuccessScreen } from './_screens/success-screen';

export default function ConfirmInvestmentScreen() {
  const flow = useSipConsentOtp();
  if (flow.success) return <InvestmentSuccessScreen />;
  if (!flow.requestId && flow.loading)
    return (
      <Page>
        <View className="bg-bg-muted h-80 w-full animate-pulse rounded-small-card" />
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
