import { router } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { HelpDrawer, IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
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
import { useSipCreationBackNavigation } from '@/hooks/wealth/sip/useSipCreationBackNavigation';

const FLOW = 'wealth_sip_consent';

const resendClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

const resendLinkClass = cn(
  textStyleClassName(mobileTextStyles.body),
  'font-helvetica-bold text-brand-secondary underline',
);

export interface InvestmentOtpScreenProps {
  investmentOrderId: string;
  otp: string;
  onOtpChange: (otp: string) => void;
  canVerify: boolean;
  onVerify: () => void;
  onResend: () => void;
  /** True when a resend is actually available — see the countdown note below. */
  canResend: boolean;
  secondsRemaining: number;
  loading: boolean;
  error?: string;
  /** Bumped on every error so an identical message still re-renders the input. */
  errorNonce?: number;
  /** Attempts exhausted; the field is disabled until a fresh code arrives. */
  locked?: boolean;
  mobileDisplay: string;
}

/** Confirm investment OTP view (`5723:20013`). */
export function InvestmentOtpScreen({
  investmentOrderId,
  otp,
  onOtpChange,
  canVerify,
  onVerify,
  onResend,
  canResend,
  secondsRemaining,
  loading,
  error,
  errorNonce = 0,
  locked = false,
  mobileDisplay,
}: InvestmentOtpScreenProps) {
  const summary = useSipOrderSummary(investmentOrderId);
  // Past the mandate, back must not reach the amount screen.
  const sipBack = useSipCreationBackNavigation({
    investmentOrderId,
    lockWhileLoading: true,
  });
  const [helpVisible, setHelpVisible] = useState(false);
  return (
    <>
      <Page contentClassName="gap-space-24">
        <PageHeader
          pageName="Enter OTP"
          leftContent={
            <IconButton
              variant="back"
              onPress={sipBack.onBack ?? (() => router.back())}
            />
          }
          rightContent={
            <IconButton variant="help" onPress={() => setHelpVisible(true)} />
          }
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
          <InvestmentOtpInput
            autoFocus
            // Remount on each new error so a repeat of the same message still
            // resets the field instead of looking like nothing happened.
            key={`sip-otp-${errorNonce}`}
            disabled={locked}
            value={otp}
            onChange={onOtpChange}
          />
          <Text className={resendClass}>
            Didn&apos;t get it?{' '}
            <Text
              className={resendLinkClass}
              onPress={canResend ? onResend : undefined}
            >
              {/*
              The countdown only runs once a code has actually been sent. If the
              first send failed there is nothing to wait for, so offering
              "Resend in 30s" would strand the user on a timer that never ticks.
            */}
              {canResend ? 'Resend OTP' : `Resend in ${secondsRemaining}s`}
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
              <NativeWindLucideIcon
                className="text-brand-decorative"
                icon={ShieldCheck}
                size={16}
                strokeWidth={1.8}
              />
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

      <HelpDrawer
        items={SIP_HELP_ITEMS}
        supportContext={{ flow: FLOW, screen: 'sip_otp' }}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </>
  );
}
