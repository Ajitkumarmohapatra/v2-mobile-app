import { IconButton } from '@/components/app/_shared';
import { BmHeaderLogo } from '@/components/app/signup/_shared';
import { Button, GoogleButton } from '@/components/ui-v2/button';
import { OTPInput } from '@/components/ui-v2/input/otp-input';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import {
  Page,
  PageFooter,
  PageHeader,
  PageHeading,
} from '@/components/ui-v2/page';
import { FAQPage } from '@/lib/faq';
import { cn } from '@/lib/utils';
import { ArrowRight, Pencil, ShieldCheck } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

const OTP_LENGTH = 6;

export interface EmailVerificationViewProps {
  email: string;
  emailError?: string;
  otp: string;
  otpError?: string;
  actionError?: string;
  emailShakeSignal?: number;
  otpShakeSignal?: number;
  otpSent: boolean;
  secondsRemaining: number;
  canSubmit: boolean;
  loading?: boolean;
  googleAvailable?: boolean;
  googleLoading?: boolean;
  /** Absent on the states that route themselves; the logo shows instead. */
  onBack?: () => void;
  onEmailBlur: () => void;
  onEmailChange: (email: string) => void;
  onEditEmail: () => void;
  onOtpChange: (otp: string) => void;
  onOtpComplete: (otp: string) => void;
  onResend: () => void;
  onSubmit: () => void;
  onVerifyWithGoogle: () => void;
}

function EmailHeader() {
  return (
    <View className="w-full gap-2">
      <PageHeading highlightedText="email" leadingText="Verify your" />
      <Text className="text-mobile-primary-text leading-[150%] text-text-secondary">
        SEBI requires us to send your investment statements and alerts via
        email. We don&apos;t read your emails.
      </Text>
    </View>
  );
}

function OrDivider() {
  return (
    <View className="w-full flex-row items-center justify-center gap-4 p-0">
      <View className="h-0.5 flex-1 bg-border-subtle p-0" />
      <Text className="font-mulish-bold text-mobile-body-text leading-[100%] text-text-tertiary">
        or
      </Text>
      <View className="h-0.5 flex-1 bg-border-subtle" />
    </View>
  );
}

function SecureFooterText() {
  return (
    <View className="w-full flex-row items-center justify-center gap-2">
      <NativeWindLucideIcon
        className="text-brand-secondary"
        icon={ShieldCheck}
        size={18}
        strokeWidth={1.9}
      />
      <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
        Your data is <Text className="font-mulish">100%</Text> secure
      </Text>
    </View>
  );
}

export function EmailVerificationView({
  email,
  emailError,
  otp,
  otpError,
  actionError,
  emailShakeSignal,
  otpShakeSignal,
  otpSent,
  secondsRemaining,
  canSubmit,
  loading = false,
  googleAvailable = false,
  googleLoading = false,
  onBack,
  onEmailBlur,
  onEmailChange,
  onEditEmail,
  onOtpChange,
  onOtpComplete,
  onResend,
  onSubmit,
  onVerifyWithGoogle,
}: EmailVerificationViewProps) {
  const canResend = otpSent && secondsRemaining <= 0 && !loading;
  const buttonStatus = googleLoading
    ? 'disabled'
    : loading
      ? 'loading'
      : otpSent && !canSubmit
        ? 'disabled'
        : 'default';

  const googleStatus = googleLoading
    ? 'loading'
    : loading
      ? 'disabled'
      : 'default';

  return (
    <Page contentClassName="flex-grow gap-6">
      <PageHeader
        pageName="Verify email"
        faqPage={FAQPage.SIGNUP_EMAIL}
        className="border-b-0"
        leftContent={
          onBack ? (
            <IconButton variant="back" onPress={onBack} />
          ) : (
            <BmHeaderLogo size="mark" />
          )
        }
      />
      <EmailHeader />
      <View className="w-full gap-6">
        <TextInput
          autoFocus={!otpSent}
          disabled={loading && !otpSent}
          error={emailError}
          label={otpSent ? 'OTP sent to' : 'Enter email'}
          onBlur={onEmailBlur}
          onChangeText={onEmailChange}
          placeholder="you@example.com"
          readOnly={otpSent}
          shakeSignal={emailShakeSignal}
          suffix={
            otpSent ? (
              <Pressable
                accessibilityLabel="Edit email"
                accessibilityRole="button"
                accessibilityState={{ disabled: loading }}
                disabled={loading}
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
          validation="external"
          value={email}
          variant="email"
        />

        {otpSent ? (
          <View className="w-full gap-4">
            <OTPInput
              autoFocus
              disabled={loading}
              error={otpError}
              label="Enter OTP"
              length={OTP_LENGTH}
              onChange={onOtpChange}
              onComplete={onOtpComplete}
              status={otpError ? 'error' : 'default'}
              shakeSignal={otpShakeSignal}
              value={otp}
            />

            <View className="flex-row items-center gap-1">
              <Text className="text-mobile-body-text leading-[150%] text-text-secondary">
                Didn&apos;t get it?{' '}
              </Text>
              <Text
                accessibilityRole="button"
                className={cn(
                  'font-mulish text-mobile-body-text leading-[150%]',
                  canResend ? 'text-text-link' : 'text-text-tertiary',
                  'font-mulish-bold underline',
                )}
                onPress={canResend ? onResend : undefined}
              >
                {canResend
                  ? 'Resend OTP'
                  : `Resend OTP in ${secondsRemaining}s`}
              </Text>
            </View>
          </View>
        ) : null}
      </View>

      <PageFooter className="gap-2 px-4">
        {actionError ? (
          <Text
            className={
              'text-center font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error'
            }
          >
            {actionError}
          </Text>
        ) : null}
        <SecureFooterText />
        <View className="w-full items-center justify-center gap-1 p-0">
          {googleAvailable && !otpSent ? (
            <>
              <GoogleButton
                status={googleStatus}
                onPress={onVerifyWithGoogle}
              />
              <OrDivider />
            </>
          ) : null}
          <Button
            icon={ArrowRight}
            size="lg"
            status={buttonStatus}
            widthStyle="fill"
            onPress={onSubmit}
          >
            {otpSent ? 'Verify OTP' : 'Send OTP'}
          </Button>
        </View>
      </PageFooter>
    </Page>
  );
}
