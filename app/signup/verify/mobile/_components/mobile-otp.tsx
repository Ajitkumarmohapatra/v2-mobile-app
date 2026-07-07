import { useVerifyOtp } from '@/api/queries/auth/useVerifyOtp';
import { ChannelEnum } from '@/api/types/auth.types';
import { AppButton } from '@/components/ui/button/button';
import {
  OtpInput,
  OTP_LENGTH,
  sanitizeOtpDigits,
} from '@/components/ui/input/otp-input';
import { ResendOtp } from '@/components/ui/input/resend-otp';
import { BmHeaderLogo } from '@/components/ui/page/bm-header-logo';
import { InlineTextLink } from '@/components/ui/text/text-link';
import { getErrorMessage } from '@/lib/observability';
import {
  isMockAuthEnabled,
  MOCK_OTP,
  verifyMockOtp,
} from '@/lib/mock-auth';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { formatMobileDisplay } from '@/lib/utils';
import { useAuthStore } from '@/store/auth';
import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { VerifyMobileHeading } from './verify-mobile-heading';

const RESEND_SECONDS = 28;

const OTP_ERROR_INCORRECT =
  'Incorrect code: Double-check the SMS and re-enter.';
const OTP_ERROR_EXPIRED = 'Code expired. Tap resend below to get a fresh one.';

export interface MobileOtpProps {
  mobile: string;
  onChangeNumber: () => void;
  onVerified: () => void;
}

/** BM Design `Mobile number OTP` — `4960:19406`. */
export default function MobileOtp({
  mobile,
  onChangeNumber,
  onVerified,
}: MobileOtpProps) {
  const insets = useSafeAreaInsets();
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
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-bg-page"
    >
      <View
        className="mx-auto w-full max-w-[390px] flex-1"
        style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
      >
        <View className="px-space-16 pt-space-8">
          <BmHeaderLogo />
        </View>

        <View className="flex-1 px-space-16 pt-space-24">
          <View className="gap-space-24">
            <View className="gap-space-8">
              <VerifyMobileHeading />
              <Text
                className={textStyleClassName(mobileTextStyles.body, {
                  colorClass: 'text-text-secondary',
                })}
              >
                OTP sent to {mobileDisplay} -{' '}
                <InlineTextLink onPress={onChangeNumber}>
                  change number
                </InlineTextLink>
              </Text>
            </View>

            <OtpInput
              autoFocus
              editable={!submitting}
              error={error}
              value={otp}
              onChangeValue={handleOtpChange}
              onComplete={handleVerify}
            />

            <ResendOtp
              secondsRemaining={secondsRemaining}
              onResend={handleResend}
            />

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
        </View>

        <View className="px-space-16 pb-space-32 pt-space-16">
          <AppButton
            disabled={!canSubmit}
            loading={submitting}
            showTrailingArrow
            size="large"
            onPress={() => handleVerify()}
          >
            Verify OTP
          </AppButton>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
