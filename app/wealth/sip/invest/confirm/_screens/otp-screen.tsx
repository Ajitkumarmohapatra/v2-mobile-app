import { router } from 'expo-router';
import { Text, View } from 'react-native';

import SecurePaymentShield from '@/assets/images/wealth/secure-payment-shield.svg';
import { IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useSipOrderSummary } from '@/hooks/wealth/sip/invest/confirm';
import {
  mobileTextStyles,
  textStyleClassName,
  textStyleProps,
} from '@/lib/theme';
import { cn } from '@/lib/utils';

import { InvestmentOtpInput } from '@/components/app/wealth/sip/invest/confirm/investment-otp-input';
import { InvestmentSummaryCard } from '@/components/app/wealth/sip/invest/confirm/investment-summary-card';

const resendClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

const resendLinkClass = cn(
  textStyleClassName(mobileTextStyles.body),
  'font-mulish-bold text-brand-secondary underline',
);

export interface InvestmentOtpScreenProps {
  otp: string;
  onOtpChange: (otp: string) => void;
  canVerify: boolean;
  onVerify: () => void;
  onResend: () => void;
  secondsRemaining: number;
  loading: boolean;
  error?: string;
  mobileDisplay: string;
}

/** Confirm investment OTP view (`5723:20013`). */
export function InvestmentOtpScreen({
  otp,
  onOtpChange,
  canVerify,
  onVerify,
  onResend,
  secondsRemaining,
  loading,
  error,
  mobileDisplay,
}: InvestmentOtpScreenProps) {
  const summary = useSipOrderSummary();
  return (
    <Page contentClassName="gap-space-24">
      <PageHeader
        pageName="Enter OTP"
        leftContent={
          <IconButton variant="back" onPress={() => router.back()} />
        }
        rightContent={<IconButton variant="help" onPress={() => {}} />}
      />

      <Stepper currentStep={7} totalSteps={7} />

      <View className="gap-space-8">
        <Text style={textStyleProps(mobileTextStyles.h1)}>
          <Text className="text-text-primary">Confirm your </Text>
          <Text className="text-brand-secondary">investment</Text>
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
        >
          Enter the OTP sent to{' '}
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            })}
          >
            {mobileDisplay}
          </Text>
        </Text>
      </View>

      <View className="w-full gap-space-8">
        <InvestmentOtpInput autoFocus value={otp} onChange={onOtpChange} />
        <Text className={resendClass}>
          Didn&apos;t get it?{' '}
          <Text
            className={resendLinkClass}
            onPress={secondsRemaining === 0 && !loading ? onResend : undefined}
          >
            {secondsRemaining > 0
              ? `Resend in ${secondsRemaining}s`
              : 'Resend OTP'}
          </Text>
        </Text>
        {error ? (
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-semantic-error',
            })}
          >
            {error}
          </Text>
        ) : null}
      </View>

      {summary.loading ? (
        <CardSkeleton height={14} />
      ) : (
        <InvestmentSummaryCard
          amount={summary.amountLabel}
          bankLabel={summary.bankLabel}
          firstPaymentDate={summary.firstPaymentDate}
          frequency={summary.frequencyLabel}
          fundName={summary.fundName ?? 'your fund'}
        />
      )}

      <PageFooter>
        <View className="w-full gap-space-16">
          <Button
            size="lg"
            status={canVerify && !loading ? 'default' : 'disabled'}
            widthStyle="fill"
            onPress={onVerify}
          >
            {loading ? 'Verifying…' : 'Verify OTP'}
          </Button>
          <View className="flex-row items-center justify-center gap-1">
            <SecurePaymentShield height={16} width={16} />
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-text-secondary',
              })}
            >
              100% Secure payment
            </Text>
          </View>
        </View>
      </PageFooter>
    </Page>
  );
}
