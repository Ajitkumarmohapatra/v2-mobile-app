import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import type { LoginUserDto } from '@/api/types/auth.types';
import { QueryRecoveryState } from '@/components/app/_shared';
import { MobileInputScreen } from '@/components/app/signup/verify/mobile/mobile-input-screen';
import { MobileOtpScreen } from '@/components/app/signup/verify/mobile/mobile-otp-screen';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, VerifiedPage } from '@/components/ui-v2/page';
import { useScreenBackHandler } from '@/hooks/shared';
import {
  useMobileInput,
  useMobileVerifiedRoute,
  useOtpVerify,
} from '@/hooks/signup/verify/mobile';
import {
  getPhoneNumberHint,
  pickerWasShown,
} from '@/lib/signup/phone-number-hint';
import { formatMobileDisplay } from '@/lib/utils';
import { useAuthStore } from '@/store/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, View } from 'react-native';

type ScreenType = 'mobile' | 'otp' | 'success';

const FLOW = 'signup_mobile_verify';
const SUCCESS_DELAY_MS = 2000;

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
  const [verifiedLoginUser, setVerifiedLoginUser] =
    useState<LoginUserDto | null>(null);
  const phoneNumberHintRequested = useRef(false);
  const [mobileFocusSignal, setMobileFocusSignal] = useState(0);

  if (hydrated && screen === null) {
    const resumed = resumableMobileDigits(otpRequest);
    if (resumed) {
      setMobile(resumed);
      setScreen('otp');
    } else {
      setScreen('mobile');
    }
  }

  const input = useMobileInput({
    onOtpSent: useCallback((digits: string) => {
      setMobile(digits);
      setScreen('otp');
    }, []),
  });
  const setMobileNumber = input.setMobile;

  useEffect(() => {
    if (screen !== 'mobile') return;
    if (Platform.OS !== 'android') return;
    if (phoneNumberHintRequested.current) return;

    phoneNumberHintRequested.current = true;
    void getPhoneNumberHint().then(({ status, digits, errorCode }) => {
      logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_MOBILE_NUMBER_HINT, {
        status,
        error_code: errorCode,
      });

      if (digits) {
        setMobileNumber(digits);
      }

      if (digits || pickerWasShown(status)) {
        setMobileFocusSignal((signal) => signal + 1);
      }
    });
  }, [screen, setMobileNumber]);

  const otp = useOtpVerify({
    mobileDigits: mobile,
    active: screen === 'otp',
    onVerified: useCallback((loginUser: LoginUserDto | null) => {
      setVerifiedLoginUser(loginUser);
      setScreen('success');
    }, []),
  });

  // Resolve the next step from a freshly fetched user while the success splash
  // is on screen, so we never route off a stale profile.
  const verifiedRoute = useMobileVerifiedRoute(
    screen === 'success',
    verifiedLoginUser,
  );

  const handleChangeNumber = useCallback(() => {
    otp.reset();
    clearOtpRequest();
    setVerifiedLoginUser(null);
    setScreen('mobile');
  }, [clearOtpRequest, otp]);

  /**
   * Number entry is where the app ends, so Back closes it.
   *
   * Every route into this screen is a `replace` — the welcome screen, and the
   * session-expiry hand-off from Profile and user details — so whatever the
   * stack still holds underneath needs the session the user no longer has.
   * Guarding on `canGoBack` meant those entries swallowed the press instead:
   * the handler claimed Back, did nothing with it, and the button read as dead.
   * Popping is no better — `/` resolves an unauthenticated user straight back
   * here, so the screen would just bounce.
   */
  const leaveNumberEntry = useCallback(() => {
    BackHandler.exitApp();
  }, []);

  useScreenBackHandler(
    screen === 'otp'
      ? handleChangeNumber
      : screen === 'success'
        ? null
        : leaveNumberEntry,
  );

  if (screen === null) {
    return <View className="flex-1 bg-bg-page" accessibilityLabel="Loading" />;
  }

  if (screen === 'success') {
    if (verifiedRoute.errorCause !== undefined) {
      return (
        <Page contentClassName="justify-center">
          <QueryRecoveryState
            error={verifiedRoute.errorCause}
            retrying={verifiedRoute.retrying}
            title="Couldn't check your account"
            onRetry={verifiedRoute.retry}
          />
        </Page>
      );
    }
    return (
      <VerifiedPage
        accent="verified"
        description="Just few more taps & you're all set"
        heading="Mobile number"
        route={verifiedRoute.route}
        routeSeconds={SUCCESS_DELAY_MS}
      />
    );
  }

  if (screen === 'otp') {
    return (
      <MobileOtpScreen
        canSubmit={otp.canSubmit}
        consentRetry={otp.consentRetry}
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
      autoReferrerName={input.autoReferrerName}
      consents={input.consents}
      allConsentsAccepted={input.allConsentsAccepted}
      detectedReferral={input.detectedReferral}
      error={input.error}
      loading={input.loading}
      mobile={input.mobile}
      mobileShakeSignal={input.mobileShakeSignal}
      referralAutoResolved={input.referralAutoResolved}
      referralCode={input.referralCode}
      referralInvalid={input.referralInvalid}
      referralOpen={input.referralOpen}
      referralResolving={input.referralResolving}
      referralUnavailable={input.referralUnavailable}
      mobileFocusSignal={mobileFocusSignal}
      onConsentsChange={input.setConsents}
      onMobileChange={setMobileNumber}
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
