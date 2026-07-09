import { AppButton } from '@/components/ui/button/button';
import { Stepper } from '@/components/ui/feedback/stepper';
import {
  OtpInput,
  OTP_LENGTH,
  sanitizeOtpDigits,
} from '@/components/ui/input/otp-input';
import { ResendOtp } from '@/components/ui/input/resend-otp';
import { AppPage } from '@/components/ui/page/app-page';
import { BmNavHeader } from '@/components/ui/page/bm-nav-header';
import { InlineTextLink } from '@/components/ui/text/text-link';
import {
  isMockAuthEnabled,
  MOCK_OTP,
  verifyMockOtp,
} from '@/lib/mock-auth';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { VerifyEmailHeading } from './verify-email-heading';

const RESEND_SECONDS = 28;
const OTP_ERROR_INCORRECT =
  'Incorrect code: Double-check the email and re-enter.';
const OTP_ERROR_EXPIRED = 'Code expired. Tap resend below to get a fresh one.';

export interface EmailOtpProps {
  email: string;
  onChangeEmail: () => void;
  onVerified: () => void;
}

/** BM Design email OTP — `4960:24078`. */
export default function EmailOtp({
  email,
  onChangeEmail,
  onVerified,
}: EmailOtpProps) {
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [secondsRemaining, setSecondsRemaining] = useState(RESEND_SECONDS);
  const [otpExpired, setOtpExpired] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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

      setSubmitting(true);
      try {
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
        onVerified();
      } finally {
        setSubmitting(false);
      }
    },
    [onVerified, otp, otpExpired, submitting],
  );

  const canSubmit = otp.length === OTP_LENGTH && !submitting;

  return (
    <AppPage
      bodyAlign="center"
      contentClassName="gap-space-24"
      footer={
        <AppButton
          disabled={!canSubmit}
          loading={submitting}
          showTrailingArrow
          size="large"
          onPress={() => handleVerify()}
        >
          Verify OTP
        </AppButton>
      }
      header={<BmNavHeader onHelpPress={() => {}} />}
    >
      <Stepper currentStep={2} totalSteps={7} />

      <View className="gap-space-8">
        <VerifyEmailHeading />
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
        >
          Enter the code sent to <Text className="text-text-primary">{email}</Text>
          {' — '}
          <InlineTextLink onPress={onChangeEmail}>change email</InlineTextLink>
        </Text>
      </View>

      <View className="gap-space-16">
        <OtpInput
          autoFocus
          editable={!submitting}
          error={error}
          value={otp}
          onChangeValue={handleOtpChange}
          onComplete={handleVerify}
        />
        <ResendOtp secondsRemaining={secondsRemaining} onResend={handleResend} />
        {isMockAuthEnabled() ? (
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-text-tertiary',
            })}
          >
            Dev mock OTP: {MOCK_OTP}
          </Text>
        ) : null}
      </View>
    </AppPage>
  );
}
