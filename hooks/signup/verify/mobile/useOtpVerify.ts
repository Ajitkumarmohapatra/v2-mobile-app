import { useCallback, useEffect, useState } from 'react';

import { useRequestOtp } from '@/api/queries/auth/useRequestOtp';
import { useVerifyOtp } from '@/api/queries/auth/useVerifyOtp';
import { ChannelEnum } from '@/api/types/auth.types';
import { sanitizeOtpInputValue } from '@/components/ui-v2/input/otp-input';
import { otpErrorCopy } from '@/lib/auth/otp-errors';
import { isMockAuthEnabled, MOCK_OTP, verifyMockOtp } from '@/lib/mock-auth';
import { logApiError } from '@/lib/observability';
import { useAuthStore } from '@/store/auth';

const FLOW = 'signup_mobile_verify';
const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;

const MOCK_ERROR_EXPIRED = 'Code expired. Tap resend below to get a fresh one.';
const MOCK_ERROR_INCORRECT =
  'Incorrect code: Double-check the SMS and re-enter.';

export interface UseOtpVerifyParams {
  /** 10-digit mobile, used only for masked display fallback. */
  mobileDigits: string;
  /**
   * True only while the OTP step is on screen. The resend countdown runs (and
   * restarts) off this — without it the timer would tick down while the user is
   * still typing their number, so the code would look expired on arrival.
   */
  active: boolean;
  /** Called once the OTP verifies (and a session is created). */
  onVerified: () => void;
}

export interface UseOtpVerify {
  otp: string;
  error: string | undefined;
  secondsRemaining: number;
  canSubmit: boolean;
  /** Single shared flag for verify + resend so the UI shows one loader. */
  loading: boolean;
  mockOtp: string | undefined;
  otpLength: number;
  changeOtp: (value: string) => void;
  verify: (code?: string) => Promise<void>;
  resend: () => Promise<void>;
  /** Reset local OTP state (call when leaving the OTP step). */
  reset: () => void;
}

/**
 * OTP-entry step of signup mobile verification. Owns the code input, resend
 * timer, real `/auth/otp/request` resend, and `/auth/otp/verify`. Errors are
 * mapped from backend codes and logged to PostHog.
 */
export function useOtpVerify({
  mobileDigits,
  active,
  onVerified,
}: UseOtpVerifyParams): UseOtpVerify {
  const verifyOtp = useVerifyOtp();
  const requestOtp = useRequestOtp();
  const otpRequest = useAuthStore((s) => s.otpRequest);

  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [secondsRemaining, setSecondsRemaining] = useState(RESEND_SECONDS);
  const [otpExpired, setOtpExpired] = useState(false);

  const verifying = verifyOtp.isPending;
  const resending = requestOtp.isPending;
  const loading = verifying || resending;

  // Start a fresh countdown each time the OTP step opens.
  useEffect(() => {
    if (!active) return;
    setSecondsRemaining(RESEND_SECONDS);
    setOtpExpired(false);
  }, [active]);

  // Resend countdown — only ticks while the OTP step is on screen.
  useEffect(() => {
    if (!active) return;
    if (secondsRemaining <= 0) {
      setOtpExpired(true);
      return;
    }
    const timer = setTimeout(
      () => setSecondsRemaining((current) => current - 1),
      1000,
    );
    return () => clearTimeout(timer);
  }, [active, secondsRemaining]);

  const reset = useCallback(() => {
    setOtp('');
    setError(undefined);
    setSecondsRemaining(RESEND_SECONDS);
    setOtpExpired(false);
  }, []);

  const changeOtp = useCallback((value: string) => {
    setOtp(value);
    setError(undefined);
  }, []);

  const verify = useCallback(
    async (code?: string) => {
      const otpDigits = sanitizeOtpInputValue(code ?? otp, OTP_LENGTH);
      if (otpDigits.length !== OTP_LENGTH || loading) return;

      if (isMockAuthEnabled()) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        const result = verifyMockOtp(otpDigits, { expired: otpExpired });
        if (result === 'expired') return setError(MOCK_ERROR_EXPIRED);
        if (result === 'incorrect') return setError(MOCK_ERROR_INCORRECT);
        onVerified();
        return;
      }

      const requestId = otpRequest.requestId;
      const identifier = otpRequest.identifier ?? `+91${mobileDigits}`;
      if (!requestId) {
        setError('OTP session expired. Go back and request a new code.');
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
        onVerified();
      } catch (err) {
        logApiError(err, {
          api: 'auth/otp/verify',
          flow: FLOW,
          screen: 'otp',
          action: 'verify',
          safePayload: { channel: 'mobile' },
        });
        setError(otpErrorCopy(err));
      }
    },
    [
      loading,
      mobileDigits,
      onVerified,
      otp,
      otpExpired,
      otpRequest.identifier,
      otpRequest.requestId,
      verifyOtp,
    ],
  );

  const resend = useCallback(async () => {
    if (secondsRemaining > 0 || loading) return;

    if (isMockAuthEnabled()) {
      reset();
      return;
    }

    const identifier = otpRequest.identifier ?? `+91${mobileDigits}`;
    try {
      const response = await requestOtp.mutateAsync({
        channel: ChannelEnum.MOBILE,
        identifier,
        referralCode: otpRequest.referralCode ?? undefined,
      });
      if (!response.success) {
        logApiError(response.error ?? 'otp_resend_unsuccessful', {
          api: 'auth/otp/request',
          flow: FLOW,
          screen: 'otp',
          action: 'resend',
          safePayload: { channel: 'mobile' },
        });
        setError(otpErrorCopy(response.error, 'Could not resend OTP. Retry.'));
        return;
      }
      reset();
    } catch (err) {
      logApiError(err, {
        api: 'auth/otp/request',
        flow: FLOW,
        screen: 'otp',
        action: 'resend',
        safePayload: { channel: 'mobile' },
      });
      setError(otpErrorCopy(err, 'Could not resend OTP. Retry.'));
    }
  }, [
    loading,
    mobileDigits,
    otpRequest.identifier,
    otpRequest.referralCode,
    requestOtp,
    reset,
    secondsRemaining,
  ]);

  return {
    otp,
    error,
    secondsRemaining,
    canSubmit: otp.length === OTP_LENGTH && !loading,
    loading,
    mockOtp: isMockAuthEnabled() ? MOCK_OTP : undefined,
    otpLength: OTP_LENGTH,
    changeOtp,
    verify,
    resend,
    reset,
  };
}
