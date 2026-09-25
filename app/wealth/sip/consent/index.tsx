import { useWealthKycEvaluationQuery } from '@/api/queries/wealth/useWealthQueries';
import { WealthOrderStatus } from '@/api/types/wealth';
import { FeedbackState } from '@/components/app/_shared';
import { InvestmentOtpScreen } from '@/components/app/wealth/sip/consent/otp-screen';
import { InvestmentSuccessScreen } from '@/components/app/wealth/sip/consent/success-screen';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page } from '@/components/ui-v2/page';
import { useScreenBackHandler } from '@/hooks/shared';
import {
  useSipConsentOtp,
  useSipOrderOutcome,
} from '@/hooks/wealth/sip/invest/confirm';
import { useWealthReadinessGate } from '@/hooks/wealth/sip/readiness';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { returnToScreen } from '@/lib/navigation/back-routing';
import { AppRoute, href } from '@/lib/routes';
import { sipLockedBackHref } from '@/lib/wealth/sip-back-routing';
import { sipOrderScopedRoute } from '@/lib/wealth/sip-navigation';
import { sipSetupStepBackHref } from '@/lib/wealth/sip-setup-back';
import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';

const FLOW = 'wealth_sip_consent';

function ConsentSkeleton() {
  return (
    <Page contentClassName="gap-6">
      <CardSkeleton height={5} />
      <CardSkeleton height={12} />
    </Page>
  );
}

function ConsentOutcome({ investmentOrderId }: { investmentOrderId: string }) {
  const outcome = useSipOrderOutcome(investmentOrderId);

  if (outcome.loading) return <ConsentSkeleton />;

  if (
    outcome.status?.trim().toLowerCase() === WealthOrderStatus.PAYMENT_PENDING
  ) {
    return (
      <Redirect
        href={sipOrderScopedRoute(AppRoute.SipPayment, investmentOrderId)}
      />
    );
  }

  return <InvestmentSuccessScreen investmentOrderId={investmentOrderId} />;
}

function InvestmentConsentFlow() {
  const investmentOrder = useSipInvestmentOrderRoute({
    fallbackToContext: true,
  });
  const missingOrderId = investmentOrder.missingOrderId;
  const resolving = investmentOrder.resolving;

  const readiness = useWealthReadinessGate({
    enabled: !missingOrderId && !resolving,
  });
  const readinessBlocked = readiness.status === 'blocked';
  const readinessFailed = readiness.status === 'error';
  const kyc = useWealthKycEvaluationQuery({
    enabled: readiness.status === 'ready' && !resolving,
  });
  const ready =
    readiness.status === 'ready' &&
    !resolving &&
    kyc.data?.kycNeeded === false &&
    !kyc.isError &&
    kyc.isFetchedAfterMount;
  useEffect(() => {
    if (
      readiness.status === 'ready' &&
      kyc.isFetchedAfterMount &&
      !kyc.isError &&
      kyc.data?.kycNeeded === true
    ) {
      router.replace(investmentOrder.route(AppRoute.WealthKycDigilocker));
    }
  }, [
    readiness.status,
    kyc.isFetchedAfterMount,
    kyc.isError,
    kyc.data?.kycNeeded,
    investmentOrder,
  ]);

  const otp = useSipConsentOtp(investmentOrder.investmentOrderId, { ready });

  const loading =
    resolving ||
    (!missingOrderId &&
      !otp.success &&
      !readinessFailed &&
      !readinessBlocked &&
      !ready);
  const investmentOrderId = investmentOrder.investmentOrderId;

  const toOrder = useCallback(
    () => returnToScreen(sipLockedBackHref(investmentOrderId)),
    [investmentOrderId],
  );

  const toPreviousStep = useCallback(
    () =>
      returnToScreen(
        sipSetupStepBackHref({
          step: 'consent',
          investmentOrderId,
          status: investmentOrder.order?.status,
        }),
      ),
    [investmentOrder.order?.status, investmentOrderId],
  );

  let onBack: (() => void) | undefined;
  if (!missingOrderId && !otp.success) {
    onBack = loading || readinessFailed ? toOrder : toPreviousStep;
  }
  useScreenBackHandler(onBack);

  const redirected = useRef(false);
  useEffect(() => {
    if (!readinessBlocked || redirected.current) return;
    redirected.current = true;
    router.replace(
      readiness.blockedReason === 'session'
        ? href(AppRoute.SignupVerifyMobile)
        : investmentOrder.route(AppRoute.SignupPanDetails),
    );
  }, [investmentOrder, readiness.blockedReason, readinessBlocked]);

  if (missingOrderId) return <SipOrderMissingState />;
  if (otp.success) {
    return (
      <ConsentOutcome investmentOrderId={investmentOrder.investmentOrderId} />
    );
  }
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
  if (kyc.isError)
    return (
      <Page>
        <FeedbackState
          title="Couldn't check KYC"
          description="Please retry before confirming your investment."
          actionLabel="Retry"
          onAction={() => void kyc.refetch()}
        />
      </Page>
    );
  if (loading) return <ConsentSkeleton />;
  return (
    <InvestmentOtpScreen
      otp={otp.otp}
      onOtpChange={otp.setOtp}
      canVerify={otp.canVerify}
      onVerify={() => void otp.submit()}
      onResend={() => void otp.resend()}
      canResend={otp.canResend}
      secondsRemaining={otp.seconds}
      loading={otp.loading}
      sending={otp.sending}
      otpOpen={otp.otpOpen}
      onConfirm={otp.confirm}
      onDismissOtp={otp.dismiss}
      error={otp.error}
      errorNonce={otp.errorNonce}
      locked={otp.locked}
      mobileDisplay={otp.maskedMobile}
      investmentOrderId={investmentOrder.investmentOrderId}
    />
  );
}

export default function InvestmentConsentScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="sip_otp">
      <InvestmentConsentFlow />
    </ErrorBoundary>
  );
}
