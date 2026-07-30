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
import { AppRoute, href } from '@/lib/routes';
import { cn } from '@/lib/utils';

import { InvestmentOtpInput } from '@/components/app/wealth/sip/invest/confirm/investment-otp-input';
import { InvestmentSummaryCard } from '@/components/app/wealth/sip/invest/confirm/investment-summary-card';
import { useSipCreationBackNavigation } from '@/hooks/wealth/sip/useSipCreationBackNavigation';

const FLOW = 'wealth_sip_consent';

const resendClass =
  'font-helvetica text-mobile-body-text leading-[14px] text-text-secondary';

const resendLinkClass = cn(
  'font-helvetica text-mobile-body-text leading-[14px]',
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
  // Past the mandate, back must not reach the amount screen. Without an order
  // ID there is no details page to return to, so Home is the honest exit.
  const sipBack = useSipCreationBackNavigation({
    investmentOrderId,
    lockWhileLoading: true,
    fallbackHref: href(AppRoute.Home),
  });
  const [helpVisible, setHelpVisible] = useState(false);
  return (
    <>
      <Page contentClassName="gap-space-24">
        <PageHeader
          pageName="Enter OTP"
          leftContent={<IconButton variant="back" onPress={sipBack.onBack} />}
          rightContent={
            <IconButton variant="help" onPress={() => setHelpVisible(true)} />
          }
        />

        <Stepper currentStep={7} totalSteps={7} />

        <View className="gap-space-8">
          <Text className="font-helvetica-medium text-mobile-heading-1 leading-[32px] text-text-primary">
            <Text className="font-helvetica-bold-italic text-text-primary">
              Confirm your{' '}
            </Text>
            <Text className="font-helvetica-bold-italic text-brand-secondary">
              investment
            </Text>
          </Text>
          <Text className="font-helvetica text-mobile-body-text leading-[14px] text-text-secondary">
            Enter the OTP sent to{' '}
            <Text className="font-mono text-mobile-body-text leading-[14px] text-text-primary">
              {mobileDisplay}
            </Text>
          </Text>
        </View>

        <View className="w-full gap-space-8">
          <InvestmentOtpInput
            autoFocus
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
              {canResend ? (
                'Resend OTP'
              ) : (
                <>
                  Resend in{' '}
                  <Text className="font-mono-bold">{secondsRemaining}s</Text>
                </>
              )}
            </Text>
          </Text>
          {error ? (
            <Text className="font-helvetica text-mobile-secondary-text leading-[12px] text-semantic-error">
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
            bankLogo={summary.bankLogo}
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
              <Text className="font-helvetica text-mobile-secondary-text leading-[12px] text-text-secondary">
                <Text className="font-mono">100%</Text> Secure payment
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
