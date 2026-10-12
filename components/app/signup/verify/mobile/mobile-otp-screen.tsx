import {
  ScreenBodyText,
  VerifyMobileHeading,
} from '@/components/app/signup/verify/mobile';
import { Button } from '@/components/ui-v2/button';
import { OTPInput } from '@/components/ui-v2/input/otp-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

export interface MobileOtpScreenProps {
  mobileDisplay: string;
  otp: string;
  error?: string;
  /** Bumped on every error so an identical message still re-renders the input. */
  errorNonce?: number;
  secondsRemaining: number;
  canSubmit: boolean;
  consentRetry?: boolean;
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
  'font-mulish text-mobile-body-text leading-[150%]',
  'font-mulish-bold text-text-link underline',
);

const resendClass =
  'font-mulish text-mobile-body-text leading-[150%] text-text-secondary';

/** Screen — Mobile number OTP (`4960:19406`). Presentational only. */
export function MobileOtpScreen({
  mobileDisplay,
  otp,
  error,
  errorNonce = 0,
  secondsRemaining,
  canSubmit,
  consentRetry = false,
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
            <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
              {mobileDisplay}
            </Text>
            {consentRetry ? null : (
              <>
                {' '}
                -{' '}
                <Text className={linkClass} onPress={onChangeNumber}>
                  change number
                </Text>
              </>
            )}
          </ScreenBodyText>
        </View>

        <OTPInput
          autoFocus
          disabled={loading || locked || consentRetry}
          error={error}
          onChange={onOtpChange}
          onComplete={onOtpComplete}
          status={error ? 'error' : 'default'}
          shakeSignal={errorNonce}
          value={otp}
        />

        {consentRetry ? null : canResend ? (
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
          {consentRetry ? 'Retry consent' : 'Verify OTP'}
        </Button>
      </PageFooter>
    </Page>
  );
}
