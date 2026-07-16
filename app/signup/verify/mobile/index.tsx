import { useCallback, useState } from 'react';

import { getMobileOtpSuccessRoute } from '@/api/services/auth/auth-flow';
import { VerifiedPage } from '@/components/ui-v2/page';
import { useMobileInput, useOtpVerify } from '@/hooks/signup/verify/mobile';
import { formatMobileDisplay } from '@/lib/utils';
import { useUserStore } from '@/store/user';

import { MobileInputScreen } from './_screens/mobile-input-screen';
import { MobileOtpScreen } from './_screens/mobile-otp-screen';

type ScreenType = 'mobile' | 'otp' | 'success';

/**
 * Signup mobile verify — thin orchestrator. All API/flow logic lives in the
 * `@/hooks/signup/verify/mobile` hooks; screens in `_screens` are presentational.
 */
export default function SignupVerifyMobileScreen() {
  const user = useUserStore((s) => s.user);
  const [screen, setScreen] = useState<ScreenType>('mobile');
  const [mobile, setMobile] = useState('');

  const input = useMobileInput({
    onOtpSent: useCallback((digits: string) => {
      setMobile(digits);
      setScreen('otp');
    }, []),
  });

  const otp = useOtpVerify({
    mobileDigits: mobile,
    active: screen === 'otp',
    onVerified: useCallback(() => setScreen('success'), []),
  });

  const handleChangeNumber = useCallback(() => {
    otp.reset();
    setScreen('mobile');
  }, [otp]);

  if (screen === 'success') {
    return (
      <VerifiedPage
        accent="verified"
        description="Just few more taps & you're all set"
        heading="Mobile number"
        route={getMobileOtpSuccessRoute(user)}
        routeSeconds={3000}
      />
    );
  }

  if (screen === 'otp') {
    return (
      <MobileOtpScreen
        canSubmit={otp.canSubmit}
        error={otp.error}
        loading={otp.loading}
        mobileDisplay={formatMobileDisplay(mobile)}
        mockOtp={otp.mockOtp}
        otp={otp.otp}
        secondsRemaining={otp.secondsRemaining}
        onChangeNumber={handleChangeNumber}
        onOtpChange={otp.changeOtp}
        onOtpComplete={otp.verify}
        onResend={otp.resend}
        onVerify={() => otp.verify()}
      />
    );
  }

  return (
    <MobileInputScreen
      canSubmit={input.canSubmit}
      consent={input.consent}
      detectedReferral={input.detectedReferral}
      error={input.error}
      loading={input.loading}
      mobile={input.mobile}
      referralCode={input.referralCode}
      referralInvalid={input.referralInvalid}
      referralOpen={input.referralOpen}
      referralResolving={input.referralResolving}
      onConsentChange={input.setConsent}
      onMobileBlur={input.markTouched}
      onMobileChange={input.setMobile}
      onReferralCodeChange={input.setReferralCode}
      onReferralToggle={input.toggleReferral}
      onSubmit={input.sendOtp}
    />
  );
}
