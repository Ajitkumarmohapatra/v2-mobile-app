import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { VerifiedPage } from '@/components/ui-v2/page';
import { useScreenBackHandler } from '@/hooks/shared';
import {
  useMobileInput,
  useMobileVerifiedRoute,
  useOtpVerify,
} from '@/hooks/signup/verify/mobile';
import { AppRoute, href } from '@/lib/routes';
import { formatMobileDisplay } from '@/lib/utils';
import { useAuthStore } from '@/store/auth';

import { MobileInputScreen } from '@/components/app/signup/verify/mobile/mobile-input-screen';
import { MobileOtpScreen } from '@/components/app/signup/verify/mobile/mobile-otp-screen';

type ScreenType = 'mobile' | 'otp' | 'success';

const FLOW = 'signup_mobile_verify';
const SUCCESS_DELAY_MS = 2000;
/** Effectively "don't navigate yet" while the destination is still resolving. */
const ROUTE_PENDING_DELAY_MS = 60_000;

interface PersistedOtpRequest {
  requestId: string | null;
  identifier: string | null;
  channel: 'email' | 'mobile' | null;
}

function resumableMobileDigits(snapshot: PersistedOtpRequest): string | null {
  if (snapshot.channel !== 'mobile') return null;
  if (!snapshot.requestId || !snapshot.identifier) return null;
  const digits = snapshot.identifier.replace(/\D/g, '').slice(-10);
  return digits.length === 10 ? digits : null;
}

function SignupVerifyMobileFlow() {
  const hydrated = useAuthStore((s) => s._hasHydrated);
  const otpRequest = useAuthStore((s) => s.otpRequest);
  const clearOtpRequest = useAuthStore((s) => s.clearOtpRequest);

  const [screen, setScreen] = useState<ScreenType | null>(null);
  const [mobile, setMobile] = useState('');

  useEffect(() => {
    if (!hydrated || screen !== null) return;
    const resumed = resumableMobileDigits(otpRequest);
    if (resumed) {
      setMobile(resumed);
      setScreen('otp');
      return;
    }
    setScreen('mobile');
  }, [hydrated, otpRequest, screen]);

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
    clearOtpRequest();
    setScreen('mobile');
  }, [clearOtpRequest, otp]);

  // OTP entry goes back to the number field, exactly as its "change number"
  // control does. The number field itself is the app's entry point for a signed
  // out user, so back there is left to the OS and closes the app; the success
  // splash is mid-navigation and must not be interruptible.
  useScreenBackHandler(
    screen === 'otp'
      ? handleChangeNumber
      : screen === 'success'
        ? null
        : undefined,
  );

  if (screen === null) {
    return <View className="flex-1 bg-bg-page" accessibilityLabel="Loading" />;
  }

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
      mobileShakeSignal={input.mobileShakeSignal}
      referralCode={input.referralCode}
      referralInvalid={input.referralInvalid}
      referralOpen={input.referralOpen}
      referralResolving={input.referralResolving}
      referralUnavailable={input.referralUnavailable}
      onConsentChange={input.setConsent}
      onMobileBlur={input.markTouched}
      onMobileChange={input.setMobile}
      onReferralCodeChange={input.setReferralCode}
      onReferralRetry={input.retryReferral}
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
