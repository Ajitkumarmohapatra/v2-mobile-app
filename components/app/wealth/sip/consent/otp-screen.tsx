import { IconButton } from '@/components/app/_shared';
import { InvestmentSummaryCard } from '@/components/app/wealth/sip/invest/confirm/investment-summary-card';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Drawer } from '@/components/ui-v2/drawer';
import { OTPInput } from '@/components/ui-v2/input/otp-input';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import {
  Page,
  PageFooter,
  PageHeader,
  PageHeading,
} from '@/components/ui-v2/page';
import { useSipOrderSummary } from '@/hooks/wealth/sip/invest/confirm';
import { useSipCreationBackNavigation } from '@/hooks/wealth/sip/useSipCreationBackNavigation';
import { FAQPage } from '@/lib/faq';
import { AppRoute, href } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { ShieldCheck } from 'lucide-react-native';
import { Text, View } from 'react-native';

const resendClass =
  'font-mulish text-mobile-body-text leading-[150%] text-text-secondary';

const resendLinkClass = cn(
  'font-mulish text-mobile-body-text leading-[150%]',
  'font-mulish-bold text-text-link underline',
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
  sending: boolean;
  otpOpen: boolean;
  onConfirm: () => void;
  onDismissOtp: () => void;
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
  sending,
  otpOpen,
  onConfirm,
  onDismissOtp,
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
  const closeOtp = () => {
    if (!loading) onDismissOtp();
  };
  return (
    <>
      <Page contentClassName="gap-6">
        <PageHeader
          pageName="Confirm Investment"
          faqPage={FAQPage.SIP_CONSENT_OTP}
          leftContent={<IconButton variant="back" onPress={sipBack.onBack} />}
        />

        <PageHeading highlightedText="investment" leadingText="Confirm your" />

        {summary.loading ? (
          <CardSkeleton height={14} />
        ) : (
          <InvestmentSummaryCard
            amount={summary.amountLabel}
            bankLabel={summary.bankLabel}
            bankLogo={summary.bankLogo}
            firstPaymentDate={summary.firstPaymentDate}
            frequency={summary.frequencyLabel}
            fundAlias={summary.fundAlias}
            fundName={summary.fundName ?? 'your fund'}
            goal={summary.goalLabel}
            unitAllocationDate={summary.unitAllocationDate}
          />
        )}

        <PageFooter>
          <View className="w-full gap-4">
            <Button
              size="lg"
              status={summary.loading ? 'disabled' : 'default'}
              widthStyle="fill"
              onPress={onConfirm}
            >
              Confirm
            </Button>
            <View className="flex-row items-center justify-center gap-1">
              <NativeWindLucideIcon
                className="text-brand-decorative"
                icon={ShieldCheck}
                size={16}
                strokeWidth={1.8}
              />
              <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
                100% Secure payment
              </Text>
            </View>
          </View>
        </PageFooter>
      </Page>

      <Drawer
        contentClassName="gap-6 px-6 pb-2 pt-4"
        dismissable={!loading}
        maxHeight="fit"
        open={otpOpen}
        padding="custom"
        onClose={closeOtp}
      >
        <View className="gap-2">
          <PageHeading highlightedText="OTP" leadingText="Verify" />
          <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
            Enter the OTP sent to{' '}
            <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
              {mobileDisplay}
            </Text>
          </Text>
        </View>

        <View className="w-full gap-2">
          <OTPInput
            autoFocus={false}
            boxVariant="outlined"
            disabled={locked}
            error={error}
            shakeSignal={errorNonce}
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
                  <Text className="font-mulish-bold">{secondsRemaining}s</Text>
                </>
              )}
            </Text>
          </Text>
        </View>

        <Button
          size="lg"
          status={canVerify && !loading ? 'default' : 'disabled'}
          widthStyle="fill"
          onPress={onVerify}
        >
          {sending ? 'Sending OTP…' : loading ? 'Verifying…' : 'Continue'}
        </Button>
      </Drawer>
    </>
  );
}
