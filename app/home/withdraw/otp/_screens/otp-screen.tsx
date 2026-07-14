import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { IconButton } from '@/components/app/_shared';
import { InvestmentOtpInput } from '@/components/app/wealth/sip/invest/confirm/investment-otp-input';
import { Button } from '@/components/ui-v2/button';
import { HelpDrawer } from '@/components/app/_shared';
import { mobileTextStyles, textStyleClassName, textStyleProps } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { WITHDRAW_FAQ_ITEMS } from '../../_shared/withdraw-data';

const OTP_LENGTH = 6;
const RESEND_SECONDS = 28;
const MOBILE_DISPLAY = '+91 93528 12654';

const linkClass = cn(
  textStyleClassName(mobileTextStyles.body),
  'font-mulish-bold text-brand-secondary underline',
);

export interface WithdrawOtpScreenProps {
  onContinue: () => void;
}

/** Withdraw OTP verification view (`4960:26894`). */
export function WithdrawOtpScreen({ onContinue }: WithdrawOtpScreenProps) {
  const [helpVisible, setHelpVisible] = useState(false);
  const [otp, setOtp] = useState('');
  const [secondsRemaining, setSecondsRemaining] = useState(RESEND_SECONDS);

  const canContinue = useMemo(() => otp.length === OTP_LENGTH, [otp]);
  const canResend = secondsRemaining <= 0;

  useEffect(() => {
    if (secondsRemaining <= 0) return;
    const timer = setInterval(() => {
      setSecondsRemaining((current) => Math.max(0, current - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsRemaining]);

  const handleResend = () => {
    if (!canResend) return;
    setSecondsRemaining(RESEND_SECONDS);
    setOtp('');
  };

  return (
    <>
      <Page contentClassName="gap-space-24">
        <PageHeader
          pageName="Verify OTP"
          leftContent={<IconButton variant="back" onPress={() => router.back()} />}
          rightContent={<IconButton variant="help" onPress={() => setHelpVisible(true)} />}
        />

        <View className="w-full gap-space-8">
          <Text
            style={textStyleProps(mobileTextStyles.h1)}
          >
            <Text className="text-text-primary">Enter </Text>
            <Text className="text-brand-secondary">OTP</Text>
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-secondary',
            })}
          >
            Code sent to {MOBILE_DISPLAY} -{' '}
            <Text className={linkClass} onPress={() => {}}>
              change number
            </Text>
          </Text>
        </View>

        <View className="w-full gap-space-8">
          <InvestmentOtpInput autoFocus value={otp} onChange={setOtp} />
          {canResend ? (
            <Pressable accessibilityRole="button" onPress={handleResend}>
              <Text
                className={textStyleClassName(mobileTextStyles.body, {
                  colorClass: 'text-text-secondary',
                })}
              >
                Didn&apos;t get it?{' '}
                <Text className={linkClass}>Resend OTP</Text>
              </Text>
            </Pressable>
          ) : (
            <Text
              className={textStyleClassName(mobileTextStyles.body, {
                colorClass: 'text-text-secondary',
              })}
            >
              Resend OTP in {secondsRemaining}s
            </Text>
          )}
        </View>
      
        <PageFooter>
          <View className="w-full gap-space-16">
            <Text
              className={cn(
                'text-center',
                textStyleClassName(mobileTextStyles.body, {
                  colorClass: 'text-text-secondary',
                }),
              )}
            >
              By entering this OTP, I authorise Capline Ventures Pvt Ltd to place
              this redemption order.
            </Text>
            <Button
              status={!canContinue ? 'disabled' : 'default'}
              size="lg" widthStyle="fill"
              onPress={onContinue}
            >
              Continue
            </Button>
          </View>
        </PageFooter>
      </Page>

      <HelpDrawer
        items={WITHDRAW_FAQ_ITEMS.map((item) => ({
          question: item.question,
          answer: item.answer,
        }))}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </>
  );
}
