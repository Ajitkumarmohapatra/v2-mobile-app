import { ArrowLeft, RotateCcw } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui-v2/button';
import { OTPInput } from '@/components/ui-v2/input/otp-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';

import { ScreenBodyText, VerifyMobileHeading } from './verify-mobile-copy';

export interface MobileOtpViewProps {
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

const helperClass = textStyleClassName(mobileTextStyles.secondary, {
  colorClass: 'text-text-tertiary',
});

export function MobileOtpView({
  mobileDisplay,
  otp,
  error,
  secondsRemaining,
  canSubmit,
  loading = false,
  mockOtp,
  onOtpChange,
  onOtpComplete,
  onChangeNumber,
  onResend,
  onVerify,
}: MobileOtpViewProps) {
  const canResend = secondsRemaining <= 0;
  const buttonStatus = loading ? 'loading' : canSubmit ? 'default' : 'disabled';

  return (
    <Page
      className="mx-auto w-full max-w-[390px]"
      contentClassName="flex-grow gap-space-24 px-space-16 py-space-24"
    >
      <PageHeader
        leftContent={
          <Button
            accessibilityLabel="Change mobile number"
            icon={ArrowLeft}
            size="icon-sm"
            variant="ghost"
            onPress={onChangeNumber}
          />
        }
        logo
      />

      <View className="w-full gap-space-24">
        <View className="w-full gap-space-8">
          <VerifyMobileHeading />
          <ScreenBodyText>
            OTP sent to {mobileDisplay} -{' '}
            <Text className={linkClass} onPress={onChangeNumber}>
              change number
            </Text>
          </ScreenBodyText>
        </View>

        <View className="w-full gap-space-16">
          <OTPInput
            autoFocus
            disabled={loading}
            error={error}
            onChange={onOtpChange}
            onComplete={onOtpComplete}
            status={error ? 'error' : 'default'}
            value={otp}
          />

          <View className="py-space-10 flex-row items-center justify-between gap-space-12 rounded-input bg-bg-elevated px-space-12">
            <Text className={cn('min-w-0 flex-1', helperClass)}>
              {canResend
                ? 'Did not receive the OTP?'
                : `Resend OTP in ${secondsRemaining}s`}
            </Text>
            <Button
              icon={RotateCcw}
              size="sm"
              status={canResend ? 'default' : 'disabled'}
              variant="ghost"
              onPress={onResend}
            >
              Resend
            </Button>
          </View>

          {mockOtp ? (
            <View className="rounded-input bg-bg-card px-space-12 py-space-8">
              <Text className={helperClass}>Dev mock OTP: {mockOtp}</Text>
            </View>
          ) : null}
        </View>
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
