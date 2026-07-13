import { Image, Text, View } from 'react-native';

import {
  ScreenBodyText,
  VerifyMobileHeading,
} from '@/components/app/signup/verify/mobile';
import { Button } from '@/components/ui-v2/button';
import { OTPInput } from '@/components/ui-v2/input/otp-input';
import { Page, PageFooter } from '@/components/ui-v2/page';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';

const WORDMARK = require('@/assets/images/bm-logo-wordmark.png');

export interface MobileOtpScreenProps {
  mobileDisplay: string;
  otp: string;
  error?: string;
  secondsRemaining: number;
  canSubmit: boolean;
  loading?: boolean;
  mockOtp?: string;
  onOtpChange: (otp: string) => void;
  onOtpComplete: (otp: string) => void;
  onChangeNumber: () => void;
  onResend: () => void;
  onVerify: () => void;
}

const linkClass = cn(
  textStyleClassName(mobileTextStyles.body),
  'font-mulish-bold text-brand-secondary underline',
);

const resendClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

/** Screen — Mobile number OTP (`4960:19406`). Presentational only. */
export function MobileOtpScreen({
  mobileDisplay,
  otp,
  error,
  secondsRemaining,
  canSubmit,
  loading = false,
  onOtpChange,
  onOtpComplete,
  onChangeNumber,
  onResend,
  onVerify,
}: MobileOtpScreenProps) {
  const canResend = secondsRemaining <= 0;
  const buttonStatus = loading ? 'loading' : canSubmit ? 'default' : 'disabled';

  return (
    <Page
      contentClassName="mx-auto w-full max-w-[358px] flex-1 pt-space-8"
      scrollable={false}
    >
      <View className="w-full items-center">
        <Image
          resizeMode="contain"
          source={WORDMARK}
          style={{ width: 207, height: 40 }}
        />
      </View>

      <View className="mt-space-16 w-full gap-space-24">
        <View className="w-full gap-space-8">
          <VerifyMobileHeading />
          <ScreenBodyText>
            OTP sent to {mobileDisplay} -{' '}
            <Text className={linkClass} onPress={onChangeNumber}>
              change number
            </Text>
          </ScreenBodyText>
        </View>

        <OTPInput
          autoFocus
          boxClassName="h-[56px] rounded-[16px]"
          disabled={loading}
          error={error}
          onChange={onOtpChange}
          onComplete={onOtpComplete}
          status={error ? 'error' : 'default'}
          value={otp}
        />

        {canResend ? (
          <Text className={resendClass}>
            Didn&apos;t get it?{' '}
            <Text className={linkClass} onPress={onResend}>
              Resend OTP
            </Text>
          </Text>
        ) : (
          <Text className={resendClass}>Resend OTP in {secondsRemaining}s</Text>
        )}
      </View>

      <PageFooter className="pb-space-32 pt-space-16">
        <View className="mx-auto w-full max-w-[358px]">
          <Button
            size="lg"
            status={buttonStatus}
            widthStyle="fill"
            onPress={onVerify}
          >
            Verify OTP
          </Button>
        </View>
      </PageFooter>
    </Page>
  );
}
