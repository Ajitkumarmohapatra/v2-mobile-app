import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import SecurePaymentShield from '@/assets/images/wealth/secure-payment-shield.svg';
import { IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { ROUTES } from '@/lib/routes';
import { mobileTextStyles, textStyleClassName, textStyleProps } from '@/lib/theme';
import { cn } from '@/lib/utils';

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
    router.replace(ROUTES.investSuccess);
  };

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
            {MOBILE_DISPLAY}
          </Text>
        </Text>
      </View>

      <View className="w-full gap-space-8">
        <InvestmentOtpInput autoFocus value={otp} onChange={setOtp} />
        <Text className={resendClass}>
          Didn&apos;t get it?{' '}
          <Text className={resendLinkClass} onPress={() => {}}>
            Resend OTP
          </Text>
        </Text>
      </View>

      <InvestmentSummaryCard />

      <PageFooter>
        <View className="w-full gap-space-16">
          <Button
            size="lg"
            status={canVerify ? 'default' : 'disabled'}
            widthStyle="fill"
            onPress={handleVerify}
          >
            Verify OTP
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
