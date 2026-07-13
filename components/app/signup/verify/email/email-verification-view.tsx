import {
  ArrowRight,
  HelpCircle,
  Pencil,
  ShieldCheck,
} from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui-v2/button';
import { OTPInput } from '@/components/ui-v2/input/otp-input';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { Stepper } from '@/components/ui/feedback/stepper';
import { BmHeaderLogo } from '@/components/ui/page/bm-header-logo';
import {
  fontFamilies,
  mobileTextStyles,
  textStyleClassName,
} from '@/lib/theme';
import { cn } from '@/lib/utils';

const OTP_LENGTH = 6;

export interface EmailVerificationViewProps {
  email: string;
  emailError?: string;
  otp: string;
  otpError?: string;
  otpSent: boolean;
  secondsRemaining: number;
  canSubmit: boolean;
  loading?: boolean;
  mockOtp?: string;
  currentStep?: number;
  totalSteps?: number;
  onEmailBlur: () => void;
  onEmailChange: (email: string) => void;
  onEditEmail: () => void;
  onOtpChange: (otp: string) => void;
  onOtpComplete: (otp: string) => void;
  onResend: () => void;
  onSubmit: () => void;
}

const bodyClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

const labelClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

const secureClass = textStyleClassName(mobileTextStyles.secondary, {
  colorClass: 'text-text-secondary',
});

const devHintClass = textStyleClassName(mobileTextStyles.secondary, {
  colorClass: 'text-text-tertiary',
});

function EmailHeader() {
  return (
    <View className="w-full gap-space-8">
      <Text
        style={{
          fontFamily: fontFamilies.denton.medium,
          fontSize: 32,
          lineHeight: 38.4,
        }}
      >
        <Text className="text-text-primary">Verify your </Text>
        <Text className="text-brand-secondary">email</Text>
      </Text>
      <Text className={bodyClass}>
        SEBI requires us to send your investment statements and alerts via
        email. We don&apos;t read your emails.
      </Text>
    </View>
  );
}

function HelpButton() {
  return (
    <Button
      icon={HelpCircle}
      iconPosition="left"
      size="sm"
      variant="outline"
      onPress={() => {}}
    >
      Help
    </Button>
  );
}

function SecureFooterText() {
  return (
    <View className="flex-row items-center justify-center gap-space-8">
      <NativeWindLucideIcon
        className="text-brand-secondary"
        icon={ShieldCheck}
        size={18}
        strokeWidth={1.9}
      />
      <Text className={secureClass}>Your data is 100% secure</Text>
    </View>
  );
}

export function EmailVerificationView({
  email,
  emailError,
  otp,
  otpError,
  otpSent,
  secondsRemaining,
  canSubmit,
  loading = false,
  mockOtp,
  currentStep = 2,
  totalSteps = 7,
  onEmailBlur,
  onEmailChange,
  onEditEmail,
  onOtpChange,
  onOtpComplete,
  onResend,
  onSubmit,
}: EmailVerificationViewProps) {
  const canResend = otpSent && secondsRemaining <= 0;
  const buttonStatus = loading ? 'loading' : canSubmit ? 'default' : 'disabled';

  return (
    <Page
      className="mx-auto w-full max-w-[390px]"
      contentClassName="flex-grow gap-space-24 px-space-16 py-space-24"
    >
      <PageHeader
        className="border-b-0"
        leftContent={<BmHeaderLogo size="mark" />}
        rightContent={<HelpButton />}
      />

      <Stepper currentStep={currentStep} totalSteps={totalSteps} />

      <View className="w-full gap-space-24">
        <EmailHeader />

        <View className="w-full gap-space-8">
          <TextInput
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus={!otpSent}
            error={emailError}
            keyboardType="email-address"
            label={otpSent ? 'OTP sent to' : 'Enter email'}
            onBlur={onEmailBlur}
            onChangeText={onEmailChange}
            placeholder="rishabh.roy@blinkmoney.in"
            readOnly={otpSent}
            suffix={
              otpSent ? (
                <Pressable
                  accessibilityLabel="Edit email"
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={onEditEmail}
                >
                  <NativeWindLucideIcon
                    className="text-brand-secondary"
                    icon={Pencil}
                    size={20}
                    strokeWidth={1.8}
                  />
                </Pressable>
              ) : null
            }
            textContentType="emailAddress"
            value={email}
            variant="email"
          />
        </View>

        {otpSent ? (
          <View className="w-full gap-space-16">
            <OTPInput
              autoFocus
              error={otpError}
              label="Enter OTP"
              length={OTP_LENGTH}
              onChange={onOtpChange}
              onComplete={onOtpComplete}
              status={otpError ? 'error' : 'default'}
              value={otp}
            />

            <View className="flex-row items-center gap-space-4">
              <Text className={labelClass}>Didn&apos;t get it? </Text>
              <Text
                accessibilityRole="button"
                className={cn(
                  textStyleClassName(mobileTextStyles.body, {
                    colorClass: canResend
                      ? 'text-brand-secondary'
                      : 'text-text-tertiary',
                  }),
                  'font-mulish-bold underline',
                )}
                onPress={canResend ? onResend : undefined}
              >
                {canResend
                  ? 'Resend OTP'
                  : `Resend OTP in ${secondsRemaining}s`}
              </Text>
            </View>

            {mockOtp ? (
              <View className="rounded-input bg-bg-card px-space-12 py-space-8">
                <Text className={devHintClass}>Dev mock OTP: {mockOtp}</Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      <PageFooter className="gap-space-16">
        <SecureFooterText />
        <Button
          icon={ArrowRight}
          size="lg"
          status={buttonStatus}
          widthStyle="fill"
          onPress={onSubmit}
        >
          {otpSent ? 'Verify OTP' : 'Send OTP'}
        </Button>
      </PageFooter>
    </Page>
  );
}
