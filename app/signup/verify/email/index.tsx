import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { EmailVerificationView } from '@/components/signup/verify/email/_components';
import { OtpSuccessView } from '@/components/signup/verify/mobile/_components';
import { sanitizeOtpInputValue } from '@/components/ui-v2/input/otp-input';
import { isMockAuthEnabled, MOCK_OTP, verifyMockOtp } from '@/lib/mock-auth';

import { validateEmailAddress } from '../helpers';

const RESEND_SECONDS = 28;
const OTP_LENGTH = 6;
const OTP_ERROR_INCORRECT =
  'Incorrect code: Double-check the email and re-enter.';
const OTP_ERROR_EXPIRED = 'Code expired. Tap resend below to get a fresh one.';

type ScreenType = 'email' | 'success';

function resolveRedirect(redirect: string | string[] | undefined): Href {
  const value = Array.isArray(redirect) ? redirect[0] : redirect;
  if (value?.startsWith('/')) return value as Href;
  return '/signup/details';
}

/** Signup email verify — BM Design `5174:25003`. */
export default function SignupVerifyEmailScreen() {
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const successRoute = resolveRedirect(redirect);

  const [screen, setScreen] = useState<ScreenType>('email');
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState<string | undefined>();
  const [secondsRemaining, setSecondsRemaining] = useState(RESEND_SECONDS);
  const [otpExpired, setOtpExpired] = useState(false);
  const [loading, setLoading] = useState(false);

  const trimmedEmail = email.trim().toLowerCase();
  const isValidEmail = validateEmailAddress(trimmedEmail);
  const emailError =
    touched && trimmedEmail.length > 0 && !isValidEmail
      ? 'Enter a valid email address'
      : undefined;

  useEffect(() => {
    if (screen !== 'success') return;
    const timer = setTimeout(() => {
      router.replace(successRoute);
    }, 2000);
    return () => clearTimeout(timer);
  }, [screen, successRoute]);

  useEffect(() => {
    if (!otpSent) return;
    if (secondsRemaining <= 0) {
      setOtpExpired(true);
      return;
    }
    const timer = setTimeout(() => {
      setSecondsRemaining((current) => current - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [otpSent, secondsRemaining]);

  const resetOtpState = useCallback(() => {
    setOtp('');
    setOtpError(undefined);
    setOtpExpired(false);
    setSecondsRemaining(RESEND_SECONDS);
  }, []);

  const handleEmailChange = useCallback(
    (value: string) => {
      setEmail(value);
      if (!otpSent) return;
      setOtpSent(false);
      resetOtpState();
    },
    [otpSent, resetOtpState],
  );

  const handleSendOtp = useCallback(async () => {
    setTouched(true);
    setOtpError(undefined);
    if (!isValidEmail || loading) return;

    setLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 400));
    resetOtpState();
    setOtpSent(true);
    setLoading(false);
  }, [isValidEmail, loading, resetOtpState]);

  const handleEditEmail = useCallback(() => {
    setOtpSent(false);
    resetOtpState();
  }, [resetOtpState]);

  const handleOtpChange = useCallback((value: string) => {
    setOtp(sanitizeOtpInputValue(value, OTP_LENGTH));
    setOtpError(undefined);
  }, []);

  const handleResend = useCallback(() => {
    if (secondsRemaining > 0 || loading) return;
    resetOtpState();
  }, [loading, resetOtpState, secondsRemaining]);

  const handleVerified = useCallback(() => {
    setScreen('success');
  }, []);

  const handleVerifyOtp = useCallback(
    async (code?: string) => {
      const digits = sanitizeOtpInputValue(code ?? otp, OTP_LENGTH);
      if (digits.length !== OTP_LENGTH || loading) return;

      setLoading(true);
      try {
        if (isMockAuthEnabled()) {
          await new Promise((resolve) => setTimeout(resolve, 400));
          const result = verifyMockOtp(digits, { expired: otpExpired });
          if (result === 'expired') {
            setOtpError(OTP_ERROR_EXPIRED);
            return;
          }
          if (result === 'incorrect') {
            setOtpError(OTP_ERROR_INCORRECT);
            return;
          }
        }
        handleVerified();
      } finally {
        setLoading(false);
      }
    },
    [handleVerified, loading, otp, otpExpired],
  );

  const handleSubmit = useCallback(() => {
    if (otpSent) {
      void handleVerifyOtp();
      return;
    }
    void handleSendOtp();
  }, [handleSendOtp, handleVerifyOtp, otpSent]);

  const canSubmit = useMemo(() => {
    if (loading) return false;
    if (otpSent) return otp.length === OTP_LENGTH;
    return isValidEmail;
  }, [isValidEmail, loading, otp.length, otpSent]);

  if (screen === 'success') {
    return <OtpSuccessView />;
  }

  return (
    <EmailVerificationView
      canSubmit={canSubmit}
      email={email}
      emailError={emailError}
      loading={loading}
      mockOtp={isMockAuthEnabled() && otpSent ? MOCK_OTP : undefined}
      otp={otp}
      otpError={otpError}
      otpSent={otpSent}
      secondsRemaining={secondsRemaining}
      onEditEmail={handleEditEmail}
      onEmailBlur={() => setTouched(true)}
      onEmailChange={handleEmailChange}
      onOtpChange={handleOtpChange}
      onOtpComplete={handleVerifyOtp}
      onResend={handleResend}
      onSubmit={handleSubmit}
    />
  );
}
