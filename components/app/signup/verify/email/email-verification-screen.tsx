import {
  ArrowRight,
  HelpCircle,
  Pencil,
  ShieldCheck,
} from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { BmHeaderLogo, Stepper } from '@/components/app/signup/_shared';
import { Button } from '@/components/ui-v2/button';
import { OTPInput } from '@/components/ui-v2/input/otp-input';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { cn } from '@/lib/utils';

const OTP_LENGTH = 6;

export interface EmailVerificationViewProps {
  email: string;
  emailError?: string;
  otp: string;
  otpError?: string;
  actionError?: string;
  otpSent: boolean;
  secondsRemaining: number;
  canSubmit: boolean;
  loading?: boolean;
  currentStep?: number;
  totalSteps?: number;
  onEmailBlur: () => void;
  onEmailChange: (email: string) => void;
  onEditEmail: () => void;
  onHelp: () => void;
  onOtpChange: (otp: string) => void;
  onOtpComplete: (otp: string) => void;
  onResend: () => void;
  onSubmit: () => void;
}

function EmailHeader() {
  return (
    <View className="w-full gap-space-8">
      <Text className="font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-primary">
        <Text className="text-text-primary">Verify your </Text>
        <Text className="text-brand-secondary">email</Text>
      </Text>
      <Text className="text-mobile-secondary-text leading-[150%] text-text-secondary">
        SEBI requires us to send your investment statements and alerts via
        email. We don&apos;t read your emails.
      </Text>
    </View>
  );
}

function HelpButton({ onPress }: { onPress: () => void }) {
  return (
    <Button
      icon={HelpCircle}
      iconPosition="left"
      size="sm"
      variant="outline"
      onPress={onPress}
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
  otpSent,
  secondsRemaining,
  canSubmit,
  loading = false,
  currentStep = 2,
  totalSteps = 7,
  onEmailBlur,
  onEmailChange,
  onEditEmail,
  onHelp,
  onOtpChange,
  onOtpComplete,
  onResend,
  onSubmit,
}: EmailVerificationViewProps) {
  const canResend = otpSent && secondsRemaining <= 0 && !loading;
  const buttonStatus = loading ? 'loading' : canSubmit ? 'default' : 'disabled';

  return (
    <Page contentClassName="flex-grow gap-6">
      <PageHeader
        className="border-b-0"
        leftContent={<BmHeaderLogo size="mark" />}
        rightContent={<HelpButton onPress={onHelp} />}
      />

      <Stepper currentStep={currentStep} totalSteps={totalSteps} />

      <View className="w-full gap-6">
        <EmailHeader />
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus={!otpSent}
          disabled={loading && !otpSent}
          error={emailError}
          keyboardType="email-address"
          label={otpSent ? 'OTP sent to' : 'Enter email'}
          onBlur={onEmailBlur}
          onChangeText={onEmailChange}
          placeholder="you@example.com"
          readOnly={otpSent}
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
          textContentType="emailAddress"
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
                  canResend ? 'text-brand-secondary' : 'text-text-tertiary',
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

      <PageFooter>
        {actionError ? (
          <Text
            className={
              'font-mulish text-center text-mobile-secondary-text leading-[150%] text-semantic-error'
            }
          >
            {actionError}
          </Text>
        ) : null}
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
