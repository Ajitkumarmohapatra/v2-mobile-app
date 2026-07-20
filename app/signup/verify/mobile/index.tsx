import { useCallback, useState } from 'react';

import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { VerifiedPage } from '@/components/ui-v2/page';
import {
  useMobileInput,
  useMobileVerifiedRoute,
  useOtpVerify,
} from '@/hooks/signup/verify/mobile';
import { AppRoute, href } from '@/lib/routes';
import { formatMobileDisplay } from '@/lib/utils';

import { MobileInputScreen } from './_screens/mobile-input-screen';
import { MobileOtpScreen } from './_screens/mobile-otp-screen';

type ScreenType = 'mobile' | 'otp' | 'success';

const FLOW = 'signup_mobile_verify';
const SUCCESS_DELAY_MS = 2000;
/** Effectively "don't navigate yet" while the destination is still resolving. */
const ROUTE_PENDING_DELAY_MS = 60_000;

function SignupVerifyMobileFlow() {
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

  // Resolve the next step from a freshly fetched user while the success splash
  // is on screen, so we never route off a stale profile.
  const { route } = useMobileVerifiedRoute(screen === 'success');

  const handleChangeNumber = useCallback(() => {
    otp.reset();
    setScreen('mobile');
  }, [otp]);

  if (screen === 'success') {
    // Until `route` resolves, the splash renders with a delay long enough that
    // it never fires; the real countdown starts the moment it lands.
    return (
      <VerifiedPage
        accent="verified"
        description="Just few more taps & you're all set"
        heading="Mobile number"
        route={route ?? href(AppRoute.SignupName)}
        routeSeconds={route ? SUCCESS_DELAY_MS : ROUTE_PENDING_DELAY_MS}
      />
    );
  }

  if (screen === 'otp') {
    return (
      <MobileOtpScreen
        canSubmit={otp.canSubmit}
        error={otp.error}
        errorNonce={otp.errorNonce}
        loading={otp.loading}
        locked={otp.locked}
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

/**
 * Signup mobile verify — thin orchestrator. All API/flow logic lives in the
 * `@/hooks/signup/verify/mobile` hooks; screens in `_screens` are presentational.
 * The boundary keeps a render crash here from tearing down the whole session.
 */
export default function SignupVerifyMobileScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="verify_mobile">
      <SignupVerifyMobileFlow />
    </ErrorBoundary>
  );
}
