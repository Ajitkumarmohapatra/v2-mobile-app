import { useCallback, useEffect, useMemo, useState } from 'react';

import { useRequestOtp } from '@/api/queries/auth/useRequestOtp';
import { useVerifyOtp } from '@/api/queries/auth/useVerifyOtp';
import { ChannelEnum } from '@/api/types/auth.types';
import { sanitizeOtpInputValue } from '@/components/ui-v2/input/otp-input';
import { sanitizeTextInputValue } from '@/components/ui-v2/input/text-input';
import { VerifiedPage } from '@/components/ui-v2/page';
import { isMockAuthEnabled, MOCK_OTP, verifyMockOtp } from '@/lib/mock-auth';
import { getErrorMessage } from '@/lib/observability';
import { formatMobileDisplay } from '@/lib/utils';
import { useAuthStore } from '@/store/auth';

import { isValidIndianMobile } from '@/lib/utils';
import type { DetectedReferral } from './_screens/mobile-input-screen';
import { MobileInputScreen } from './_screens/mobile-input-screen';
import { MobileOtpScreen } from './_screens/mobile-otp-screen';

type ScreenType = 'mobile' | 'otp' | 'success';

const OTP_LENGTH = 6;
const RESEND_SECONDS = 28;
const OTP_ERROR_INCORRECT =
  'Incorrect code: Double-check the SMS and re-enter.';
const OTP_ERROR_EXPIRED = 'Code expired. Tap resend below to get a fresh one.';

const MOCK_REFERRAL_CODE = 'ABC123';
const MOCK_REFERRER = 'Rishabh Roy';

/**
 * MOCK referral lookup — there is no referral-by-number endpoint yet. Numbers
 * listed here are treated as "already referred" and auto-show the referral card;
 * every other number shows no referral card (referrals are detected, never typed).
 */
const MOCK_REFERRED_NUMBERS: Record<string, DetectedReferral> = {
  '9352801265': { code: MOCK_REFERRAL_CODE, referredByName: MOCK_REFERRER },
};

function detectReferralByNumber(digits: string): DetectedReferral | null {
  return MOCK_REFERRED_NUMBERS[digits] ?? null;
}

/** Signup mobile verify — hooks + business logic; screens render in `_screens`. */
export default function SignupVerifyMobileScreen() {
  const [screen, setScreen] = useState<ScreenType>('mobile');
  const [mobile, setMobile] = useState('');

  // --- Mobile input state ---
  const requestOtp = useRequestOtp();
  const setOtpRequest = useAuthStore((s) => s.setOtpRequest);
  const [mobileInput, setMobileInput] = useState('');
  const [touched, setTouched] = useState(false);
  const [consent, setConsent] = useState(false);
  const [referralOpen, setReferralOpen] = useState(false);
  const [referralCode, setReferralCode] = useState('');
  const [submitError, setSubmitError] = useState<string | undefined>();

  const digits = sanitizeTextInputValue('phone', mobileInput);
  const isValid = isValidIndianMobile(digits);

  const inputError = useMemo(() => {
    if (submitError) return submitError;
    if (touched && digits.length === 10 && !isValid) {
      return 'Enter a valid 10-digit Indian mobile number';
    }
    return undefined;
  }, [digits.length, isValid, submitError, touched]);

  const detected = useMemo(
    () => (isValid ? detectReferralByNumber(digits) : null),
    [digits, isValid],
  );

  const requesting = requestOtp.isPending;
  const canSubmitMobile = isValid && consent && !requesting;

  const handleSendOtp = useCallback(async () => {
    setTouched(true);
    setSubmitError(undefined);
    if (!canSubmitMobile) return;

    const identifier = `+91${digits}`;
    const manualReferral = referralCode.trim() || undefined;
    const referralForOtp = detected?.code ?? manualReferral;

    if (isMockAuthEnabled()) {
      setOtpRequest({
        requestId: 'mock-request-id',
        identifier,
        channel: 'mobile',
        referralCode: referralForOtp ?? null,
      });
      setMobile(digits);
      setScreen('otp');
      return;
    }

    try {
      const response = await requestOtp.mutateAsync({
        channel: ChannelEnum.MOBILE,
        identifier,
        referralCode: referralForOtp,
      });
      if (!response.success) {
        setSubmitError(response.error ?? 'Could not send OTP. Try again.');
        return;
      }
      setMobile(digits);
      setScreen('otp');
    } catch (err) {
      setSubmitError(getErrorMessage(err));
    }
  }, [
    canSubmitMobile,
    detected,
    digits,
    referralCode,
    requestOtp,
    setOtpRequest,
  ]);

  // --- OTP state ---
  const verifyOtp = useVerifyOtp();
  const otpRequest = useAuthStore((s) => s.otpRequest);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState<string | undefined>();
  const [secondsRemaining, setSecondsRemaining] = useState(RESEND_SECONDS);
  const [otpExpired, setOtpExpired] = useState(false);
  const verifying = verifyOtp.isPending;

  useEffect(() => {
    if (screen !== 'otp') return;
    if (secondsRemaining <= 0) {
      setOtpExpired(true);
      return;
    }
    const timer = setTimeout(() => {
      setSecondsRemaining((current) => current - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [screen, secondsRemaining]);

  const handleOtpChange = useCallback((value: string) => {
    setOtp(value);
    setOtpError(undefined);
  }, []);

  const handleResend = useCallback(() => {
    if (secondsRemaining > 0) return;
    setOtp('');
    setOtpError(undefined);
    setOtpExpired(false);
    setSecondsRemaining(RESEND_SECONDS);
  }, [secondsRemaining]);

  const handleChangeNumber = useCallback(() => {
    setOtp('');
    setOtpError(undefined);
    setSecondsRemaining(RESEND_SECONDS);
    setOtpExpired(false);
    setScreen('mobile');
  }, []);

  const handleVerify = useCallback(
    async (code?: string) => {
      const otpDigits = sanitizeOtpInputValue(code ?? otp, OTP_LENGTH);
      if (otpDigits.length !== OTP_LENGTH || verifying) return;

      if (isMockAuthEnabled()) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        const result = verifyMockOtp(otpDigits, { expired: otpExpired });
        if (result === 'expired') {
          setOtpError(OTP_ERROR_EXPIRED);
          return;
        }
        if (result === 'incorrect') {
          setOtpError(OTP_ERROR_INCORRECT);
          return;
        }
        setScreen('success');
        return;
      }

      const requestId = otpRequest.requestId;
      const identifier = otpRequest.identifier ?? `+91${mobile}`;
      if (!requestId) {
        setOtpError('OTP session expired. Go back and request a new code.');
        return;
      }

      try {
        await verifyOtp.mutateAsync({
          requestId,
          otpCode: otpDigits,
          identifier,
          channel: ChannelEnum.MOBILE,
          generateAuth: true,
        });
        setScreen('success');
      } catch (err) {
        setOtpError(getErrorMessage(err));
      }
    },
    [
      mobile,
      otp,
      otpExpired,
      otpRequest.identifier,
      otpRequest.requestId,
      verifying,
      verifyOtp,
    ],
  );

  if (screen === 'success') {
    return (
      <VerifiedPage
        accent="verified"
        description="Just few more taps & you're all set"
        heading="Mobile number"
        route={{ pathname: '/signup/intent' }}
        routeSeconds={3000}
      />
    );
  }

  if (screen === 'otp') {
    return (
      <MobileOtpScreen
        canSubmit={otp.length === OTP_LENGTH && !verifying}
        error={otpError}
        loading={verifying}
        mobileDisplay={formatMobileDisplay(mobile)}
        mockOtp={isMockAuthEnabled() ? MOCK_OTP : undefined}
        otp={otp}
        secondsRemaining={secondsRemaining}
        onChangeNumber={handleChangeNumber}
        onOtpChange={handleOtpChange}
        onOtpComplete={handleVerify}
        onResend={handleResend}
        onVerify={() => handleVerify()}
      />
    );
  }

  return (
    <MobileInputScreen
      canSubmit={canSubmitMobile}
      consent={consent}
      detectedReferral={detected}
      error={inputError}
      loading={requesting}
      mobile={mobileInput}
      referralCode={referralCode}
      referralOpen={referralOpen}
      onConsentChange={setConsent}
      onMobileBlur={() => setTouched(true)}
      onMobileChange={setMobileInput}
      onReferralCodeChange={setReferralCode}
      onReferralToggle={() => setReferralOpen((open) => !open)}
      onSubmit={handleSendOtp}
    />
  );
}
