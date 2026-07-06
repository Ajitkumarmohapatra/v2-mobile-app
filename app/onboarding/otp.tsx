import { AppButton } from '@/components/ui/AppButton';
import { BmHeaderLogo } from '@/components/ui/BmHeaderLogo';
import { OtpInput, OTP_LENGTH, sanitizeOtpDigits } from '@/components/ui/OtpInput';
import { OtpSuccessView } from '@/components/ui/OtpSuccessView';
import { ResendOtp } from '@/components/ui/ResendOtp';
import { InlineTextLink } from '@/components/ui/TextLink';
import { VerifyMobileHeading } from '@/components/ui/VerifyMobileHeading';
import { formatMobileDisplay } from '@/lib/format-mobile';
import { MOCK_OTP, verifyMockOtp } from '@/lib/mock-auth';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme-tokens';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const RESEND_SECONDS = 28;

const OTP_ERROR_INCORRECT =
  'Incorrect code: Double-check the SMS and re-enter.';
const OTP_ERROR_EXPIRED =
  'Code expired. Tap resend below to get a fresh one.';

/** BM Design `Mobile number OTP` — `4960:19406`. */
export default function MobileOtpScreen() {
  const insets = useSafeAreaInsets();
  const { mobile } = useLocalSearchParams<{ mobile?: string }>();
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [secondsRemaining, setSecondsRemaining] = useState(RESEND_SECONDS);
  const [submitting, setSubmitting] = useState(false);
  const [verified, setVerified] = useState(false);
  const [otpExpired, setOtpExpired] = useState(false);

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

  useEffect(() => {
    if (!verified) return;

    const timer = setTimeout(() => {
      router.replace({ pathname: '/onboarding/intent' });
    }, 2000);

    return () => clearTimeout(timer);
  }, [verified]);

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
      await new Promise((resolve) => setTimeout(resolve, 400));

      const result = verifyMockOtp(digits, { expired: otpExpired });

      if (result === 'expired') {
        setError(OTP_ERROR_EXPIRED);
        setSubmitting(false);
        return;
      }

      if (result === 'incorrect') {
        setError(OTP_ERROR_INCORRECT);
        setSubmitting(false);
        return;
      }

      setSubmitting(false);
      setVerified(true);
    },
    [otp, otpExpired, submitting],
  );

  const canSubmit = otp.length === OTP_LENGTH && !submitting && !verified;
  const mobileDisplay = formatMobileDisplay(mobile);

  if (verified) {
    return (
      <View className="mx-auto w-full max-w-[390px] flex-1 bg-text-on-accent">
        <OtpSuccessView />
      </View>
    );
  }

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
                <InlineTextLink onPress={() => router.back()}>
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

            {__DEV__ ? (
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
