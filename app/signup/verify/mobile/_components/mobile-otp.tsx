import { useVerifyOtp } from '@/api/queries/auth/useVerifyOtp';
import { ChannelEnum } from '@/api/types/auth.types';
import { MobileOtpView } from '@/components/signup/verify/mobile/_components';
import { OTP_LENGTH, sanitizeOtpDigits } from '@/components/ui/input/otp-input';
import { isMockAuthEnabled, MOCK_OTP, verifyMockOtp } from '@/lib/mock-auth';
import { getErrorMessage } from '@/lib/observability';
import { formatMobileDisplay } from '@/lib/utils';
import { useAuthStore } from '@/store/auth';
import { useCallback, useEffect, useState } from 'react';

const RESEND_SECONDS = 28;
const OTP_ERROR_INCORRECT =
  'Incorrect code: Double-check the SMS and re-enter.';
const OTP_ERROR_EXPIRED = 'Code expired. Tap resend below to get a fresh one.';

export interface MobileOtpProps {
  mobile: string;
  onChangeNumber: () => void;
  onVerified: () => void;
}

/** BM Design `4960:19406` — Mobile number OTP. */
export default function MobileOtp({
  mobile,
  onChangeNumber,
  onVerified,
}: MobileOtpProps) {
  const verifyOtp = useVerifyOtp();
  const otpRequest = useAuthStore((s) => s.otpRequest);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [secondsRemaining, setSecondsRemaining] = useState(RESEND_SECONDS);
  const [otpExpired, setOtpExpired] = useState(false);
  const submitting = verifyOtp.isPending;

  useEffect(() => {
    if (secondsRemaining <= 0) {
      setOtpExpired(true);
      return;
    }
    const timer = setTimeout(() => {
      setSecondsRemaining((current) => current - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [secondsRemaining]);

  const handleOtpChange = useCallback((value: string) => {
    setOtp(value);
    setError(undefined);
  }, []);

  const handleResend = useCallback(() => {
    if (secondsRemaining > 0) return;
    setOtp('');
    setError(undefined);
    setOtpExpired(false);
    setSecondsRemaining(RESEND_SECONDS);
  }, [secondsRemaining]);

  const handleVerify = useCallback(
    async (code?: string) => {
      const digits = sanitizeOtpDigits(code ?? otp);
      if (digits.length !== OTP_LENGTH || submitting) return;

      if (isMockAuthEnabled()) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        const result = verifyMockOtp(digits, { expired: otpExpired });
        if (result === 'expired') {
          setError(OTP_ERROR_EXPIRED);
          return;
        }
        if (result === 'incorrect') {
          setError(OTP_ERROR_INCORRECT);
          return;
        }
        onVerified();
        return;
      }

      const requestId = otpRequest.requestId;
      const identifier = otpRequest.identifier ?? `+91${mobile}`;
      if (!requestId) {
        setError('OTP session expired. Go back and request a new code.');
        return;
      }

      try {
        await verifyOtp.mutateAsync({
          requestId,
          otpCode: digits,
          identifier,
          channel: ChannelEnum.MOBILE,
          generateAuth: true,
        });
        onVerified();
      } catch (err) {
        setError(getErrorMessage(err));
      }
    },
    [
      mobile,
      onVerified,
      otp,
      otpExpired,
      otpRequest.identifier,
      otpRequest.requestId,
      submitting,
      verifyOtp,
    ],
  );

  const canSubmit = otp.length === OTP_LENGTH && !submitting;
  const mobileDisplay = formatMobileDisplay(mobile);

  return (
    <MobileOtpView
      canSubmit={canSubmit}
      error={error}
      loading={submitting}
      mobileDisplay={mobileDisplay}
      mockOtp={isMockAuthEnabled() ? MOCK_OTP : undefined}
      otp={otp}
      secondsRemaining={secondsRemaining}
      onChangeNumber={onChangeNumber}
      onOtpChange={handleOtpChange}
      onOtpComplete={handleVerify}
      onResend={handleResend}
      onVerify={() => handleVerify()}
    />
  );
}
