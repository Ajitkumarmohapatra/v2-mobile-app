import { AppButton } from '@/components/ui/button/button';
import { Stepper } from '@/components/ui/feedback/stepper';
import { AppPage } from '@/components/ui/page/app-page';
import { PageHeader } from '@/components/ui/page/page-header';
import {
  fontFamilies,
  mobileTextStyles,
  textStyleClassName,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import SecurePaymentShield from '@/assets/images/wealth/secure-payment-shield.svg';

import { InvestmentOtpInput } from './_components/investment-otp-input';
import { InvestmentSummaryCard } from './_components/investment-summary-card';

const OTP_LENGTH = 6;
const MOBILE_DISPLAY = '+91 9876543210';

const resendClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

const resendLinkClass = cn(
  textStyleClassName(mobileTextStyles.body),
  'font-mulish-bold text-brand-secondary underline',
);

/**
 * App screen — confirm investment OTP (`5723:20013`).
 * Shown after DigiLocker identity is verified.
 */
export default function ConfirmInvestmentScreen() {
  const [otp, setOtp] = useState('');

  const canVerify = useMemo(() => otp.length === OTP_LENGTH, [otp]);

  const handleVerify = () => {
    if (!canVerify) return;
    // TODO: wire SIP consent OTP verification API.
    router.replace('/wealth/sip/invest/success' as Href);
  };

  return (
    <AppPage
      contentClassName="gap-space-24"
      footer={
        <View className="w-full gap-space-16">
          <AppButton
            size="large"
            disabled={!canVerify}
            onPress={handleVerify}
          >
            Verify OTP
          </AppButton>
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
      }
      header={
        <>
          <PageHeader
            showBack
            title="Enter OTP"
            onBackPress={() => router.back()}
            onHelpPress={() => {}}
          />
          <View className="h-px w-full bg-border-subtle" />
        </>
      }
      pinFooter
      scroll
    >
      <Stepper currentStep={7} totalSteps={7} />

      <View className="gap-space-8">
        <Text
          style={{
            fontFamily: fontFamilies.denton.medium,
            fontSize: 32,
            lineHeight: 38.4,
          }}
        >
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
            {MOBILE_DISPLAY}
          </Text>
        </Text>
      </View>

      <View className="w-full gap-space-8">
        <InvestmentOtpInput
          autoFocus
          value={otp}
          onChange={setOtp}
        />
        <Text className={resendClass}>
          Didn&apos;t get it?{' '}
          <Text className={resendLinkClass} onPress={() => {}}>
            Resend OTP
          </Text>
        </Text>
      </View>

      <InvestmentSummaryCard />
    </AppPage>
  );
}
