import {
  ArrowLeft,
  ArrowRight,
  HelpCircle,
  Pencil,
  ShieldCheck,
  Zap,
} from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui-v2/button';
import { OTPInput } from '@/components/ui-v2/input/otp-input';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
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
  onBack?: () => void;
  onEmailBlur: () => void;
  onEmailChange: (email: string) => void;
  onEditEmail: () => void;
  onOtpChange: (otp: string) => void;
  onOtpComplete: (otp: string) => void;
  onResend: () => void;
  onSubmit: () => void;
}

const headingClass = cn(
  textStyleClassName(mobileTextStyles.h1),
  'font-mulish-bold text-text-primary',
);

const accentHeadingClass = cn(headingClass, 'text-brand-secondary');

const bodyClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

const labelClass = textStyleClassName(mobileTextStyles.secondary, {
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
      <Text className={headingClass}>
        Verify your <Text className={accentHeadingClass}>email</Text>
      </Text>
      <Text className={bodyClass}>
        SEBI requires us to send your investment statements and alerts via
        email. We don&apos;t read your emails.
      </Text>
    </View>
  );
}

function ProgressBar() {
  return (
    <View className="w-full flex-row gap-space-4">
      {Array.from({ length: 7 }).map((_, index) => (
        <View
          key={index}
          className={cn(
            'h-space-4 min-w-0 flex-1 rounded-full',
            index < 2 ? 'bg-brand-accent' : 'bg-border-subtle',
          )}
        />
      ))}
    </View>
  );
}

function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Button
      accessibilityLabel="Go back"
      icon={ArrowLeft}
      size="icon-sm"
      variant="ghost"
      onPress={onPress}
    />
  );
}

function HeaderLogo() {
  return (
    <View className="h-space-40 w-space-40 items-center justify-center rounded-full bg-brand-accent">
      <NativeWindLucideIcon
        className="text-text-primary"
        icon={Zap}
        size={22}
        strokeWidth={2.2}
      />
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
  onBack,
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
        leftContent={onBack ? <BackButton onPress={onBack} /> : <HeaderLogo />}
        rightContent={<HelpButton />}
      />

      <ProgressBar />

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
              <Text className={labelClass}>Didn&apos;t get it?</Text>
              <Text
                accessibilityRole="button"
                className={cn(
                  labelClass,
                  'font-mulish-bold underline',
                  canResend ? 'text-brand-secondary' : 'text-text-tertiary',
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
