import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useResendWithdrawalOtpMutation,
  useVerifyWithdrawalMutation,
} from '@/api/queries/wealth/useWealthQueries';
import {
  actionButtonStatus,
  WithdrawPageHeader,
} from '@/components/app/wealth/withdraw/withdraw-page-states';
import { Button } from '@/components/ui-v2/button';
import { OTPInput } from '@/components/ui-v2/input/otp-input';
import { Page, PageFooter, PageHeading } from '@/components/ui-v2/page';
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
import { FAQPage } from '@/lib/faq';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import {
  AppRoute,
  homeRoute,
  href,
  transactionDetailsRoute,
} from '@/lib/routes';
import { openSupportCall } from '@/lib/support';
import { isWithdrawalAlreadyPlaced } from '@/lib/wealth/withdrawal';
import { useUserStore } from '@/store/user';
import { useWealthRedemptionFlowStore } from '@/store/wealth';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

const FLOW = 'wealth_withdraw';
const OTP_LENGTH = 6;
const RESEND_SECONDS = 28;

const SECONDARY_BODY_TEXT_CLASS =
  'font-mulish text-mobile-body-text leading-[150%] text-text-secondary';
const LINK_TEXT_CLASS =
  'font-mulish-bold text-mobile-body-text leading-[150%] text-text-link underline';

function openWithdrawalStatus(withdrawalId: string): void {
  useWealthRedemptionFlowStore.getState().resetRedemptionFlow();
  router.replace(
    transactionDetailsRoute(withdrawalId, { returnTo: homeRoute() }),
  );
}

export function WithdrawOtpScreen() {
  const draft = useWealthRedemptionFlowStore((state) => state.draft);
  const setDraft = useWealthRedemptionFlowStore(
    (state) => state.setRedemptionDraft,
  );
  const resendOtp = useResendWithdrawalOtpMutation();
  const verifyWithdrawal = useVerifyWithdrawalMutation();
  const attemptLimit = useOtpAttemptLimit();
  const registeredMobile = useUserStore((state) => state.user?.mobile);
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState<string>();
  const [errorNonce, setErrorNonce] = useState(0);
  const [secondsRemaining, setSecondsRemaining] = useState(RESEND_SECONDS);
  const isOtpRequestPending = verifyWithdrawal.isPending || resendOtp.isPending;
  const { onBack } = useScreenBack(
    isOtpRequestPending ? null : href(AppRoute.WealthWithdrawConfirm),
  );

  const registeredMobileLabel =
    registeredMobile?.trim() || 'your registered mobile';
  const withdrawalId = draft.withdrawalId?.trim() ?? '';
  const requestId = draft.requestId?.trim() ?? '';
  const hasWithdrawalSession = withdrawalId !== '' && requestId !== '';
  const canResend = secondsRemaining <= 0 && !isOtpRequestPending;
  const canContinue =
    otpCode.length === OTP_LENGTH &&
    hasWithdrawalSession &&
    !attemptLimit.isLocked &&
    !isOtpRequestPending;
  const otpInputError =
    otpError ??
    (attemptLimit.isLocked
      ? 'Too many wrong tries. Request a new code.'
      : undefined);

  useEffect(() => {
    if (secondsRemaining <= 0) return;
    const timer = setInterval(() => {
      setSecondsRemaining((current) => Math.max(0, current - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsRemaining]);

  const verifyWithdrawalOtp = async () => {
    if (!canContinue) return;
    setOtpError(undefined);
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_OTP_SUBMIT, {
      attempts_remaining: attemptLimit.attemptsRemaining,
    });
    try {
      await verifyWithdrawal.mutateAsync({
        withdrawalId,
        requestId,
        otpCode,
      });
      haptics.success();
      openWithdrawalStatus(withdrawalId);
    } catch (failure) {
      if (isWithdrawalAlreadyPlaced(failure)) {
        openWithdrawalStatus(withdrawalId);
        return;
      }
      logApiError(failure, {
        api: 'wealth/withdrawals/verify',
        flow: FLOW,
        screen: 'otp',
        action: 'verify',
        safePayload: {
          attempts_remaining: attemptLimit.attemptsRemaining,
        },
      });
      const otpErrorCode = getOtpErrorCode(failure);
      if (!isInfraError(failure) && otpErrorCode) attemptLimit.recordFailure();
      if (isTerminalOtpError(failure)) attemptLimit.lock();
      setOtpError(
        otpErrorCopy(
          failure,
          "Couldn't verify this code. Please try again.",
          'wealth/withdrawals/verify',
        ),
      );
      setErrorNonce((nonce) => nonce + 1);
      haptics.error();
      setOtpCode('');
    }
  };

  const resendWithdrawalOtp = async () => {
    if (!canResend) return;
    setOtpError(undefined);
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_WITHDRAW_OTP_RESEND);
    try {
      const nextRequestId = await resendOtp.mutateAsync(withdrawalId);
      setDraft({ requestId: nextRequestId });
      attemptLimit.reset();
      setOtpCode('');
      setSecondsRemaining(RESEND_SECONDS);
    } catch (failure) {
      if (isWithdrawalAlreadyPlaced(failure)) {
        openWithdrawalStatus(withdrawalId);
        return;
      }
      logApiError(failure, {
        api: 'wealth/withdrawals/otp',
        flow: FLOW,
        screen: 'otp',
        action: 'resend',
      });
      setOtpError(
        otpErrorCopy(
          failure,
          "Couldn't resend the code. Please try again.",
          'wealth/withdrawals/otp',
        ),
      );
      haptics.error();
    }
  };
  const runExclusiveOtpAction = useSubmitGuard(
    async (otpAction: () => Promise<void>) => {
      await otpAction();
    },
  );

  const handleOtpChange = (code: string) => {
    setOtpError(undefined);
    setOtpCode(code);
  };

  const handleChangeNumberPress = () => {
    openSupportCall({ flow: FLOW, screen: 'change_mobile' });
  };

  const handleResendPress = () => {
    void runExclusiveOtpAction(resendWithdrawalOtp);
  };

  const handleContinuePress = () => {
    void runExclusiveOtpAction(verifyWithdrawalOtp);
  };

  const handleEnterAmountAgainPress = () => {
    router.replace(href(AppRoute.WealthWithdrawAmount));
  };

  if (!hasWithdrawalSession) {
    return (
      <Page>
        <View className="flex-1 justify-center gap-4">
          <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary">
            Withdrawal session expired
          </Text>
          <Text className="text-mobile-body-text leading-[150%] text-text-secondary">
            Go back and enter the withdrawal amount again.
          </Text>
          <Button
            size="lg"
            widthStyle="fill"
            onPress={handleEnterAmountAgainPress}
          >
            Enter amount again
          </Button>
        </View>
      </Page>
    );
  }

  return (
    <Page contentClassName="gap-6">
      <WithdrawPageHeader
        faqPage={FAQPage.WITHDRAW_OTP}
        pageName="Verify OTP"
        onBack={onBack}
      />

      <View className="w-full gap-2">
        <PageHeading highlightedText="OTP" leadingText="Enter" />
        <Text className={SECONDARY_BODY_TEXT_CLASS}>
          Code sent to{' '}
          <Text className="font-mulish">{registeredMobileLabel}</Text> -{' '}
          <Text className={LINK_TEXT_CLASS} onPress={handleChangeNumberPress}>
            change number
          </Text>
        </Text>
      </View>

      <View className="w-full gap-2">
        <OTPInput
          autoFocus
          disabled={attemptLimit.isLocked || isOtpRequestPending}
          error={otpInputError}
          length={OTP_LENGTH}
          shakeSignal={errorNonce}
          value={otpCode}
          onChange={handleOtpChange}
        />
        {canResend ? (
          <Pressable accessibilityRole="button" onPress={handleResendPress}>
            <Text className={SECONDARY_BODY_TEXT_CLASS}>
              Didn&apos;t get it?{' '}
              <Text className={LINK_TEXT_CLASS}>Resend OTP</Text>
            </Text>
          </Pressable>
        ) : (
          <Text className={SECONDARY_BODY_TEXT_CLASS}>
            Resend OTP in{' '}
            <Text className="font-mulish">{secondsRemaining}s</Text>
          </Text>
        )}
      </View>

      <PageFooter>
        <View className="w-full gap-4">
          <Text className={`text-center ${SECONDARY_BODY_TEXT_CLASS}`}>
            By entering this OTP, I authorise Capline Ventures Pvt Ltd to place
            this redemption order.
          </Text>
          <Button
            status={actionButtonStatus(verifyWithdrawal.isPending, canContinue)}
            size="lg"
            widthStyle="fill"
            onPress={handleContinuePress}
          >
            Continue
          </Button>
        </View>
      </PageFooter>
    </Page>
  );
}
