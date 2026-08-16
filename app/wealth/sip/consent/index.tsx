import { FeedbackState } from '@/components/app/_shared';
import { InvestmentOtpScreen } from '@/components/app/wealth/sip/consent/otp-screen';
import { InvestmentSuccessScreen } from '@/components/app/wealth/sip/consent/success-screen';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page } from '@/components/ui-v2/page';
import { useScreenBackHandler } from '@/hooks/shared';
import { useSipConsentOtp } from '@/hooks/wealth/sip/invest/confirm';
import { useWealthReadinessGate } from '@/hooks/wealth/sip/readiness';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { returnToScreen } from '@/lib/navigation/back-routing';
import { AppRoute, href } from '@/lib/routes';
import { sipLockedBackHref } from '@/lib/wealth/sip-back-routing';
import { sipSetupStepBackHref } from '@/lib/wealth/sip-setup-back';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';

const FLOW = 'wealth_sip_consent';

function ConfirmInvestment() {
  const sipOrder = useSipInvestmentOrderRoute({ fallbackToContext: true });
  const missingOrder = sipOrder.missingOrderId;
  /**
   * The order is not known *yet* — the setup context is still being read back.
   *
   * `missingOrderId` is deliberately false here, so without this the screen
   * would read "an order exists" and start the readiness gate and the consent
   * OTP against an empty id. Neither is a read: the gate posts pre-verification
   * and the OTP is sent to the user's phone.
   */
  const resolving = sipOrder.resolving;

  /**
   * Last line of defence before the order is placed.
   *
   * Verifying this OTP is what triggers core-server's purchase-plan creation,
   * and that throws "Investment account not found" — permanently failing the
   * order — when the FP account was never provisioned. Every normal path
   * reaches this screen through the readiness step, so on the happy path the
   * stored run is still fresh and this costs no request at all; it only does
   * real work for a deep link, a restored route, or a stale resume that came
   * in around the step.
   */
  const readiness = useWealthReadinessGate({
    enabled: !missingOrder && !resolving,
  });
  const readinessBlocked = readiness.status === 'blocked';
  const readinessFailed = readiness.status === 'error';
  const ready = readiness.status === 'ready' && !resolving;

  const flow = useSipConsentOtp(sipOrder.investmentOrderId, { ready });

  // Sending the consent OTP, or still confirming readiness before it can be
  // sent — both are "nothing for the user to do yet". So is waiting for the
  // context to come back, which is why `resolving` shows the same skeleton.
  const sending =
    resolving ||
    (!missingOrder &&
      !flow.success &&
      !readinessFailed &&
      !readinessBlocked &&
      (!ready || (!flow.requestId && flow.loading)));
  const investmentOrderId = sipOrder.investmentOrderId;

  const toOrder = useCallback(
    () => returnToScreen(sipLockedBackHref(investmentOrderId)),
    [investmentOrderId],
  );

  /**
   * With the OTP on screen there is a real step behind this one — identity KYC
   * — and this screen used to name none, so Back fell through to a pop. The
   * setup chain `replace`s, so the only thing left under it is Home: one press
   * on the last screen of the flow and the whole run was gone.
   */
  const toPreviousStep = useCallback(
    () =>
      returnToScreen(
        sipSetupStepBackHref({
          step: 'consent',
          investmentOrderId,
          status: sipOrder.order?.status,
        }),
      ),
    [investmentOrderId, sipOrder.order?.status],
  );

  useScreenBackHandler(
    missingOrder || flow.success
      ? undefined
      : sending || readinessFailed
        ? toOrder
        : toPreviousStep,
  );

  // A missing session or an unverified PAN is not something this screen can
  // resolve — hand the user back to the step that can.
  const navigated = useRef(false);
  useEffect(() => {
    if (!readinessBlocked || navigated.current) return;
    navigated.current = true;
    router.replace(
      readiness.blockedReason === 'session'
        ? href(AppRoute.SignupVerifyMobile)
        : sipOrder.route(AppRoute.SignupPanDetails),
    );
  }, [readiness.blockedReason, readinessBlocked, sipOrder]);

  if (missingOrder) return <SipOrderMissingState />;
  if (flow.success)
    return (
      <InvestmentSuccessScreen investmentOrderId={sipOrder.investmentOrderId} />
    );
  if (readinessFailed)
    return (
      <Page contentClassName="gap-6">
        <FeedbackState
          actionLabel="Retry"
          description={readiness.message}
          title={readiness.title ?? "Couldn't confirm your account setup"}
          tone="error"
          loading={readiness.retrying}
          onAction={readiness.retrying ? undefined : readiness.retry}
        />
      </Page>
    );
  if (sending)
    return (
      <Page contentClassName="gap-6">
        <CardSkeleton height={5} />
        <CardSkeleton height={12} />
      </Page>
    );
  return (
    <InvestmentOtpScreen
      otp={flow.otp}
      onOtpChange={flow.setOtp}
      canVerify={flow.canVerify}
      onVerify={() => void flow.submit()}
      onResend={() => void flow.resend()}
      canResend={flow.canResend}
      secondsRemaining={flow.seconds}
      loading={flow.loading}
      error={flow.error}
      errorNonce={flow.errorNonce}
      locked={flow.locked}
      mobileDisplay={flow.maskedMobile}
      investmentOrderId={sipOrder.investmentOrderId}
    />
  );
}

export default function ConfirmInvestmentScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="sip_otp">
      <ConfirmInvestment />
    </ErrorBoundary>
  );
}
