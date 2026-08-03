import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useTriggerRedemptionMutation,
  useVerifyRedemptionConsentMutation,
} from '@/api/queries/wealth/useWealthQueries';
import { HelpDrawer, IconButton } from '@/components/app/_shared';
import { InvestmentOtpInput } from '@/components/app/wealth/sip/invest/confirm/investment-otp-input';
import { Button } from '@/components/ui-v2/button';
import { Numerals } from '@/components/ui-v2/numerals';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import {
  useOtpAttemptLimit,
  useScreenBack,
  useSubmitGuard,
} from '@/hooks/shared';
import {
  getOtpErrorCode,
  isTerminalOtpError,
  otpErrorCopy,
} from '@/lib/auth/otp-errors';
import { isInfraError } from '@/lib/errors';
import { WITHDRAW_FAQ_ITEMS } from '@/lib/mock/withdraw-data';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import { openSupportEmail } from '@/lib/support';
import { cn } from '@/lib/utils';
import { useUserStore } from '@/store/user';
import { useWealthRedemptionFlowStore } from '@/store/wealth';

const FLOW = 'wealth_withdraw';
const OTP_LENGTH = 6;
const RESEND_SECONDS = 28;

const linkClass = cn(
  'font-mulish text-mobile-body-text leading-[150%]',
  'font-mulish-bold text-brand-secondary underline',
);

export function WithdrawOtpScreen({ onContinue }: { onContinue: () => void }) {
  const draft = useWealthRedemptionFlowStore((state) => state.draft);
  const setDraft = useWealthRedemptionFlowStore(
    (state) => state.setRedemptionDraft,
  );
  const trigger = useTriggerRedemptionMutation();
  const verify = useVerifyRedemptionConsentMutation();
  const attemptLimit = useOtpAttemptLimit();
  // Back returns to the amount step, and drops the request ID on the way: the
  // OTP behind it is spent, and the amount screen triggers a fresh one when it
  // is submitted again.
  // Back returns to the confirm step and drops the request on the way: the OTP
  // behind it is spent, so the next attempt must raise a fresh one rather than
  // resume a request whose code no longer works.
  const { onBack } = useScreenBack(href(AppRoute.WealthWithdrawConfirm), {
    beforeLeave: () =>
      setDraft({ requestId: null, requestFundId: null, requestAmount: null }),
  });
  // The OTP goes to the user's registered mobile, so that is the number shown.
  // A hardcoded one told every user someone else's number.
  const mobile = useUserStore((state) => state.user?.mobile);
  const mobileDisplay = mobile?.trim()
    ? mobile.trim()
    : 'your registered mobile';
  const [helpVisible, setHelpVisible] = useState(false);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string>();
  const [secondsRemaining, setSecondsRemaining] = useState(RESEND_SECONDS);
  const canResend = secondsRemaining <= 0 && !trigger.isPending;
  const canContinue = useMemo(
    () =>
      otp.length === OTP_LENGTH &&
      Boolean(draft.requestId) &&
      !attemptLimit.isLocked &&
      !verify.isPending,
    [attemptLimit.isLocked, draft.requestId, otp.length, verify.isPending],
  );

  useEffect(() => {
    if (secondsRemaining <= 0) return;
    const timer = setInterval(() => {
      setSecondsRemaining((current) => Math.max(0, current - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsRemaining]);

  const runVerify = useCallback(async () => {
    if (!canContinue || !draft.requestId) return;
    setError(undefined);
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_OTP_SUBMIT, {
      attempts_remaining: attemptLimit.attemptsRemaining,
    });
    try {
      const response = await verify.mutateAsync({
        requestId: draft.requestId,
        otpCode: otp,
      });
      if (
        response.success !== true ||
        !Number.isFinite(response.submitted) ||
        !Number.isFinite(response.consentPending) ||
        !Number.isFinite(response.failed)
      ) {
        throw new Error('Invalid redemption verification response');
      }
      if (
        response.failed > 0 &&
        response.submitted === 0 &&
        response.consentPending === 0
      ) {
        throw new Error('Redemption order submission failed');
      }
      // The request is spent. Clearing it here means a back-navigation or a
      // resumed journey cannot present a consumed OTP as if it were live.
      setDraft({ requestId: null, requestFundId: null, requestAmount: null });
      onContinue();
    } catch (failure) {
      logApiError(failure, {
        api: 'wealth/redemptions/consent/verify',
        flow: FLOW,
        screen: 'otp',
        action: 'verify',
        safePayload: {
          attempts_remaining: attemptLimit.attemptsRemaining,
        },
      });
      const otpCode = getOtpErrorCode(failure);
      if (!isInfraError(failure) && otpCode) attemptLimit.recordFailure();
      if (isTerminalOtpError(failure)) attemptLimit.lock();
      setError(
        otpErrorCopy(
          failure,
          "Couldn't verify this code. Please try again.",
          'wealth/redemptions/consent/verify',
        ),
      );
      setOtp('');
    }
  }, [
    attemptLimit,
    canContinue,
    draft.requestId,
    onContinue,
    otp,
    setDraft,
    verify,
  ]);
  const submit = useSubmitGuard(runVerify);

  const runResend = useCallback(async () => {
    if (!canResend || !draft.fundId || !draft.amount) return;
    setError(undefined);
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_OTP_RESEND);
    try {
      const response = await trigger.mutateAsync({
        fundId: draft.fundId,
        amount: draft.amount,
      });
      if (!response.success || !response.requestId?.trim()) {
        throw new Error('Redemption OTP resend was not accepted');
      }
      // Stamped with the fund and amount it was raised for, so the confirm
      // screen's "same withdrawal, resumed" check stays truthful after a resend.
      setDraft({
        requestId: response.requestId,
        requestFundId: draft.fundId,
        requestAmount: draft.amount,
      });
      attemptLimit.reset();
      setOtp('');
      setSecondsRemaining(RESEND_SECONDS);
    } catch (failure) {
      logApiError(failure, {
        api: 'wealth/redemptions/consent/trigger',
        flow: FLOW,
        screen: 'otp',
        action: 'resend',
      });
      setError(
        otpErrorCopy(
          failure,
          "Couldn't resend the code. Please try again.",
          'wealth/redemptions/consent/trigger',
        ),
      );
    }
  }, [attemptLimit, canResend, draft.amount, draft.fundId, setDraft, trigger]);
  const resend = useSubmitGuard(runResend);

  if (!draft.requestId || !draft.fundId || !draft.amount) {
    return (
      <Page>
        <View className="flex-1 justify-center gap-space-16">
          <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary">
            Withdrawal session expired
          </Text>
          <Text className="text-mobile-body-text leading-[150%] text-text-secondary">
            Go back and enter the withdrawal amount again.
          </Text>
          <Button
            // Backing out to re-enter the amount — navigation, not a confirm.
            haptic={false}
            size="lg"
            widthStyle="fill"
            onPress={() => router.replace(href(AppRoute.WealthWithdrawAmount))}
          >
            Enter amount again
          </Button>
        </View>
      </Page>
    );
  }

  return (
    <>
      <Page contentClassName="gap-space-24">
        <PageHeader
          pageName="Verify OTP"
          leftContent={<IconButton variant="back" onPress={onBack} />}
          rightContent={
            <IconButton variant="help" onPress={() => setHelpVisible(true)} />
          }
        />

        <View className="w-full gap-space-8">
          <Text className="font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-primary">
            <Text className="text-text-primary">Enter </Text>
            <Text className="text-brand-secondary">OTP</Text>
          </Text>
          <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
            Code sent to <Text className="font-mulish">{mobileDisplay}</Text> -{' '}
            <Text
              className={linkClass}
              onPress={() =>
                openSupportEmail({ flow: FLOW, screen: 'change_mobile' })
              }
            >
              change number
            </Text>
          </Text>
        </View>

        <View className="w-full gap-space-8">
          <InvestmentOtpInput
            autoFocus
            disabled={attemptLimit.isLocked || verify.isPending}
            value={otp}
            onChange={(value) => {
              setError(undefined);
              setOtp(value);
            }}
          />
          {error ? (
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
              <Numerals>{error}</Numerals>
            </Text>
          ) : null}
          {attemptLimit.isLocked ? (
            <Text className="text-mobile-secondary-text leading-[150%] text-semantic-error">
              Too many wrong tries. Request a new code.
            </Text>
          ) : null}
          {canResend ? (
            <Pressable accessibilityRole="button" onPress={() => void resend()}>
              <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
                Didn&apos;t get it?{' '}
                <Text className={linkClass}>Resend OTP</Text>
              </Text>
            </Pressable>
          ) : (
            <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
              Resend OTP in{' '}
              <Text className="font-mulish">{secondsRemaining}s</Text>
            </Text>
          )}
        </View>

        <PageFooter>
          <View className="w-full gap-space-16">
            <Text
              className={cn(
                'text-center',
                'font-mulish text-mobile-body-text leading-[150%] text-text-secondary',
              )}
            >
              By entering this OTP, I authorise Capline Ventures Pvt Ltd to
              place this redemption order.
            </Text>
            <Button
              status={
                verify.isPending
                  ? 'loading'
                  : canContinue
                    ? 'default'
                    : 'disabled'
              }
              size="lg"
              widthStyle="fill"
              onPress={() => void submit()}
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
