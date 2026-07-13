import { Text, View } from 'react-native';

import {
  ScreenBodyText,
  VerifyMobileHeading,
} from '@/components/app/signup/verify/mobile';
import { Button } from '@/components/ui-v2/button';
import { OTPInput } from '@/components/ui-v2/input/otp-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';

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
    <Page>
      <PageHeader logo={true} />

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
          textClassName="text-lg"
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

      <PageFooter>
        <Button
          size="lg"
          status={buttonStatus}
          widthStyle="fill"
          onPress={onVerify}
        >
          Verify OTP
        </Button>
      </PageFooter>
    </Page>
  );
}
