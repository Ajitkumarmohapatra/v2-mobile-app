import { useAdditionalDetailsEvaluationQuery } from '@/api/queries/wealth/useWealthQueries';
import { IconButton } from '@/components/app/_shared';
import { BankNote } from '@/components/app/wealth/sip/bank-account/bank-progress';
import { autopayContribution } from '@/components/app/wealth/sip/bank-account/mandate/autopay-summary';
import { MandateStateScreen } from '@/components/app/wealth/sip/bank-account/mandate/mandate-state-screen';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import {
  Page,
  PageFooter,
  PageHeader,
  PageHeading,
} from '@/components/ui-v2/page';
import { useScreenBackHandler } from '@/hooks/shared';
import {
  useMandateBank,
  useMandateSession,
} from '@/hooks/wealth/sip/bank-account/mandate';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { FAQPage } from '@/lib/faq';
import { logApiError } from '@/lib/observability';
import { AppRoute } from '@/lib/routes';
import { MANDATE_COPY } from '@/lib/wealth/mandate-copy';
import { sipLockedBackHref } from '@/lib/wealth/sip-back-routing';
import { returnToScreen } from '@/lib/wealth/sip-navigation';
import { resolveVerificationRoute } from '@/lib/wealth/sip-stage';
import { router, useIsFocused } from 'expo-router';
import { Check, FileText, ShieldCheck } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

const FLOW = 'wealth_mandate';

// Continue resolves the details gate; the following readiness step owns KYC.
function MandateSuccess() {
  // No setup-context fallback: Continue must act on the explicitly named order.
  const sipOrder = useSipInvestmentOrderRoute();
  const session = useMandateSession(sipOrder.investmentOrderId);
  // Display only — names the account the approved mandate is now tied to.
  const bank = useMandateBank(sipOrder.investmentOrderId);
  const navigated = useRef(false);
  const [showSetupSummary, setShowSetupSummary] = useState(false);
  // Only the focused screen hands off; anything else would replace whatever
  // route happens to be above this one.
  const focused = useIsFocused();

  const approved = session.phase === 'approved';
  const orderRoute = sipOrder.route;

  const detailsQuery = useAdditionalDetailsEvaluationQuery({
    enabled: approved,
  });

  const nextStepFailed = detailsQuery.isError;
  // This is a financial navigation gate, so cached data may keep the approved
  // outcome visible but cannot arm a handoff while its fresh read is still in
  // flight or has failed.
  const nextStepResolved =
    !detailsQuery.isFetching &&
    !detailsQuery.isError &&
    detailsQuery.data !== undefined;

  /**
   * Approval is the point of no return, so Back is swallowed rather than
   * dropped through to the OS, which would close the app mid-flow.
   *
   * Except when the next step cannot be resolved. Then the only control on
   * screen is a retry against a read that is failing, and swallowing Back on
   * top of that leaves the user with no way off the screen at all — for a step
   * that has already *succeeded*. AutoPay is done and recorded server-side; the
   * SIP's own page can resume it whenever the gate recovers.
   */
  const leave = useCallback(() => {
    returnToScreen(sipLockedBackHref(sipOrder.investmentOrderId));
  }, [sipOrder.investmentOrderId]);

  useScreenBackHandler(
    sipOrder.missingOrderId
      ? undefined
      : showSetupSummary
        ? () => setShowSetupSummary(false)
        : nextStepFailed
          ? leave
          : null,
  );

  useEffect(() => {
    if (!detailsQuery.error) return;
    logApiError(detailsQuery.error, {
      api: 'wealth/additional-details/evaluation',
      flow: FLOW,
      screen: 'mandate_success',
      action: 'resolve_next_step',
      safePayload: { investment_order_id: sipOrder.investmentOrderId },
    });
  }, [detailsQuery.error, sipOrder.investmentOrderId]);

  const nextRoute =
    approved && nextStepResolved
      ? resolveVerificationRoute({
          additionalDetailsComplete: detailsQuery.data?.complete ?? null,
        })
      : null;

  useEffect(() => {
    if (navigated.current || !focused) return;

    /**
     * Deep-linked or re-entered without an approval behind it. The status
     * endpoint is the authority, so anything else goes back to the screen that
     * owns the wait rather than showing an approval that did not happen.
     */
    if (!approved && session.phase !== 'loading') {
      navigated.current = true;
      router.replace(
        orderRoute(
          session.phase === 'order_closed'
            ? AppRoute.SipOrderFailed
            : session.phase === 'failed'
              ? AppRoute.SipBankAccountMandateFailed
              : AppRoute.SipBankAccountMandate,
        ),
      );
      return;
    }
  }, [approved, focused, orderRoute, session.phase]);

  /**
   * Re-read the gate, and say so when the answer has not changed.
   *
   * A retry that silently returns the same failure is indistinguishable from a
   * button that does nothing — the spinner is gone by the time the user looks
   * for it, and the error line still reads exactly as it did before the tap.
   */
  const [retrying, setRetrying] = useState(false);
  const [retriedAt, setRetriedAt] = useState<number | null>(null);
  const retry = useCallback(async () => {
    setRetrying(true);
    try {
      await detailsQuery.refetch();
      setRetriedAt(Date.now());
    } finally {
      setRetrying(false);
    }
  }, [detailsQuery]);

  if (sipOrder.missingOrderId) return <SipOrderMissingState />;

  if (showSetupSummary && approved) {
    const needsDetails = detailsQuery.data?.complete === false;
    return (
      <Page contentClassName="gap-6">
        <PageHeader
          faqPage={FAQPage.MANDATE_SUCCESS}
          pageName="Investment setup"
          leftContent={
            <IconButton
              variant="back"
              onPress={() => setShowSetupSummary(false)}
            />
          }
        />
        <View className="flex-row items-center gap-2 rounded-xl border border-semantic-success bg-semantic-succ-bg p-3">
          <NativeWindLucideIcon
            icon={Check}
            size={18}
            className="text-semantic-success"
          />
          <Text className="font-mulish-bold text-mobile-secondary-text text-semantic-success">
            UPI AutoPay is active
          </Text>
        </View>
        <PageHeading
          leadingText="Continue to start your"
          highlightedText="SIP"
        />
        <Text className="font-mulish text-mobile-body-text text-text-secondary">
          Your SIP is not active yet.
        </Text>
        <View className="gap-4 rounded-xl bg-bg-card p-4">
          <View className="flex-row items-center gap-3">
            <NativeWindLucideIcon
              icon={Check}
              size={20}
              className="text-semantic-success"
            />
            <Text className="flex-1 font-mulish-bold text-mobile-body-text text-text-primary">
              UPI AutoPay · Active
            </Text>
          </View>
          <View className="flex-row items-center gap-3">
            <NativeWindLucideIcon
              icon={FileText}
              size={20}
              className="text-text-secondary"
            />
            <Text className="flex-1 font-mulish text-mobile-body-text text-text-primary">
              {needsDetails
                ? 'Fill additional details'
                : 'Complete remaining checks'}{' '}
              · Next
            </Text>
          </View>
          <View className="flex-row items-center gap-3">
            <NativeWindLucideIcon
              icon={ShieldCheck}
              size={20}
              className="text-text-secondary"
            />
            <Text className="flex-1 font-mulish text-mobile-body-text text-text-primary">
              Confirm investment with OTP · Last step
            </Text>
          </View>
        </View>
        <BankNote>
          Your SIP starts only after these steps are completed.
        </BankNote>
        {nextStepFailed ? (
          <Text className="font-mulish text-mobile-secondary-text text-semantic-error">
            We couldn&apos;t confirm the next step. Check again to continue.
          </Text>
        ) : null}
        <PageFooter>
          <Button
            size="lg"
            widthStyle="fill"
            status={
              nextStepFailed
                ? 'disabled'
                : retrying || !nextRoute
                  ? 'loading'
                  : 'default'
            }
            onPress={() => {
              if (!nextRoute || navigated.current) return;
              navigated.current = true;
              router.replace(orderRoute(nextRoute));
            }}
          >
            Continue to SIP setup
          </Button>
          {nextStepFailed ? (
            <Button
              variant="link"
              widthStyle="fill"
              onPress={() => void retry()}
            >
              Check again
            </Button>
          ) : null}
        </PageFooter>
      </Page>
    );
  }

  /*
    Until the approval is read back this screen has nothing to confirm, so it
    waits under its skeleton — inside the same page it will settle into, never a
    separate one, which is what used to remount the whole frame on arrival.
  */

  return (
    <MandateStateScreen
      actions={
        approved && nextStepFailed
          ? [
              {
                label: 'Retry',
                loading: retrying,
                onPress: () => void retry(),
              },
              {
                label: 'Back to this SIP',
                variant: 'secondary',
                onPress: leave,
              },
            ]
          : [
              {
                label: 'Continue',
                disabled: !approved || !nextRoute,
                loading: approved && !nextStepResolved,
                onPress: () => {
                  if (!approved || !nextRoute || !focused || navigated.current)
                    return;
                  setShowSetupSummary(true);
                },
              },
            ]
      }
      phase="approved"
      contribution={autopayContribution(sipOrder.order)}
      nextStep={
        nextStepResolved
          ? detailsQuery.data?.complete === false
            ? 'details'
            : 'setup'
          : undefined
      }
      bank={bank}
      copy={approved ? MANDATE_COPY.approved : undefined}
      loading={!approved}
      errorLine={
        approved && nextStepFailed
          ? "AutoPay succeeded, but we couldn't resolve the next step."
          : undefined
      }
      faqPage={FAQPage.MANDATE_SUCCESS}
      noticeLine={
        approved && nextStepFailed && retriedAt
          ? 'Checked again just now — still no answer. Your AutoPay is set up either way; you can pick this SIP up from its own page.'
          : undefined
      }
    />
  );
}

export default function MandateSuccessScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="mandate_success">
      <MandateSuccess />
    </ErrorBoundary>
  );
}
