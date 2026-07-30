import { Text, View } from 'react-native';

import {
  ScreenBodyText,
  VerifyMobileHeading,
} from '@/components/app/signup/verify/mobile';
import { Button } from '@/components/ui-v2/button';
import { OTPInput } from '@/components/ui-v2/input/otp-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { cn } from '@/lib/utils';

export interface MobileOtpScreenProps {
  mobileDisplay: string;
  otp: string;
  error?: string;
  /** Bumped on every error so an identical message still re-renders the input. */
  errorNonce?: number;
  secondsRemaining: number;
  canSubmit: boolean;
  loading?: boolean;
  /** Attempts exhausted — input and verify are disabled until a resend. */
  locked?: boolean;
  mockOtp?: string;
  onOtpChange: (otp: string) => void;
  onOtpComplete: (otp: string) => void;
  onChangeNumber: () => void;
  onResend: () => void;
  onVerify: () => void;
}

const linkClass = cn(
  'font-helvetica text-mobile-body-text leading-[14px]',
  'font-helvetica-bold text-brand-secondary underline',
);

const resendClass =
  'font-helvetica text-mobile-body-text leading-[14px] text-text-secondary';

/** Screen — Mobile number OTP (`4960:19406`). Presentational only. */
export function MobileOtpScreen({
  mobileDisplay,
  otp,
  error,
  errorNonce = 0,
  secondsRemaining,
  canSubmit,
  loading = false,
  locked = false,
  onOtpChange,
  onOtpComplete,
  onChangeNumber,
  onResend,
  onVerify,
}: MobileOtpScreenProps) {
  const canResend = secondsRemaining <= 0 && !loading;
  const buttonStatus = loading ? 'loading' : canSubmit ? 'default' : 'disabled';

  return (
    <Page>
      <PageHeader logo={true} />
      <View className="w-full gap-6">
        <View className="w-full gap-2">
          <VerifyMobileHeading />
          <ScreenBodyText>
            OTP sent to{' '}
            <Text className="font-mono text-text-secondary">
              {mobileDisplay}
            </Text>{' '}
            -{' '}
            <Text className={linkClass} onPress={onChangeNumber}>
              change number
            </Text>
          </ScreenBodyText>
        </View>

        <OTPInput
          autoFocus
          // Remount on each new error so a repeat of the same message still
          // resets the field state instead of looking like nothing happened.
          key={`otp-${errorNonce}`}
          textClassName="text-xl font-normal"
          disabled={loading || locked}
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
