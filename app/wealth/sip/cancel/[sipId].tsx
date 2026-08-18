import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { IconButton } from '@/components/app/_shared';
import { FeedbackState } from '@/components/app/_shared/feedback-state';
import { CancelRequestSentScreen } from '@/components/app/wealth/sip/cancel/cancel-request-sent-screen';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { CheckboxInput } from '@/components/ui-v2/input/checkbox-input';
import { Numerals } from '@/components/ui-v2/numerals';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useSipFundDetails } from '@/hooks/home/useSipFundDetails';
import { useScreenBack, useSubmitGuard } from '@/hooks/shared';
import { FAQPage } from '@/lib/faq';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import { AppRoute, href, sipDetailsRoute } from '@/lib/routes';
import { supportWhatsAppUrl } from '@/lib/support';
import { cn, formatRupees } from '@/lib/utils';
import { formatNextPaymentDate } from '@/lib/wealth/next-payment-date';
import { sipCancellationMessage } from '@/lib/wealth/sip-cancellation-request';
import { formatSipFrequency } from '@/lib/wealth/sip-summary';
import { useUserStore } from '@/store/user';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

const FLOW = 'wealth_sip_cancel';

/** Stands in for a user id the session could not produce. Support can still
 *  find the account from the chat's phone number — an empty line cannot. */
const UNKNOWN_USER_ID = 'Not available';

function Divider() {
  return <View className="h-px w-full bg-border-subtle" />;
}

function ConsequenceItem({
  title,
  subtitle,
  tone = 'error',
}: {
  title: string;
  subtitle: string;
  /** `error` for what is lost, `success` for what survives. */
  tone?: 'error' | 'success';
}) {
  return (
    <View className="w-full gap-0">
      <Text
        className={cn(
          'font-mulish text-mobile-body-text leading-[150%]',
          tone === 'success' ? 'text-semantic-success' : 'text-semantic-error',
        )}
      >
        <Numerals>{title}</Numerals>
      </Text>
      <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
        <Numerals>{subtitle}</Numerals>
      </Text>
    </View>
  );
}

/**
 * Cancel confirmation screen (`5723:21896`).
 *
 * Two things this screen deliberately does not do.
 *
 * It does not call the cancel API. Cancellation is not self-serve — the request
 * goes to support over WhatsApp with the order's identifiers already written
 * out, and the team completes it. So nothing here reports a plan as cancelled.
 *
 * It does not take its figures from the route. Every number is read off the
 * order itself, through the same cache the SIP details screen has already
 * warmed. They used to arrive as query params built by the caller, which made
 * the last screen before a cancellation show whatever snapshot that caller
 * happened to encode — and `₹0` for a deep link, a cold start, or a caller that
 * left a param out.
 */
function CancelPlanFlow() {
  const { sipId } = useLocalSearchParams<{ sipId?: string }>();
  const orderId = typeof sipId === 'string' ? sipId.trim() : '';
  const { state, order, refreshing, refetch } = useSipFundDetails(orderId);
  const userId = useUserStore((store) => store.user?.id);

  const [acknowledged, setAcknowledged] = useState(false);
  // `confirm` → `sent` is a state change, not a route change: the user is in
  // WhatsApp by then, and pushing a screen under them would be waiting for them
  // on return with no way back to what they were reading.
  const [step, setStep] = useState<'confirm' | 'sent'>('confirm');
  const [submitError, setSubmitError] = useState<string>();

  // Backing out of a cancellation means keeping the SIP, so it returns to that
  // SIP. With no ID in the route there is no SIP to return to — the screen is
  // already showing its "unavailable" state — and Home is all that is left.
  const { onBack } = useScreenBack(
    orderId ? sipDetailsRoute(orderId) : href(AppRoute.Home),
  );

  /**
   * The fund lookup is not consulted here on purpose.
   *
   * This screen needs the order and nothing else: its amount, its cadence, the
   * fund it names and what it has put in — all of which the order's own detail
   * response carries. Gating on `state.kind === 'ready'` would let a
   * rate-limited funds list stand between a user and the way to cancel, which
   * is the one thing this screen exists to provide.
   */
  const amount = order?.amount ?? null;
  const frequency = order?.frequency?.trim() || 'daily';
  const cadence = formatSipFrequency(frequency) || 'Daily';
  const isMonthly = frequency.toLowerCase() === 'monthly';
  const schemeName =
    (state.kind === 'ready' ? state.data.fundName : order?.fundName?.trim()) ||
    'Your fund';
  /**
   * What this order has put in. The resolved figure when every read landed,
   * and otherwise the order's own accounting — which is the source that answer
   * is built on anyway, and the only one still readable when the fund is not.
   */
  const investedValue =
    state.kind === 'ready'
      ? state.data.investedValue
      : (order?.holdings?.totalInvestedValue ?? null);
  /** core-server's date. Never computed here — see `next-payment-date`. */
  const finalPayment = formatNextPaymentDate(order);
  /**
   * A year of this order's instalments, in the cadence it actually runs on.
   *
   * Both halves used to be wrong for a monthly SIP: the count was fixed at 365,
   * and an amount that could not be parsed fell back to a literal `200`, so the
   * screen quoted a figure derived from an amount the user had never chosen.
   * Nothing is shown at all when the amount cannot be read.
   */
  const projectedReturns =
    amount != null && amount > 0
      ? formatRupees(Math.round(amount * (isMonthly ? 12 : 365)))
      : null;

  const message = useMemo(
    () =>
      sipCancellationMessage({
        userId: userId?.trim() || UNKNOWN_USER_ID,
        orderId: order?.investmentOrderId?.trim() || orderId,
        schemeName,
        sipAmount: amount ?? 0,
        frequency: cadence,
      }),
    [amount, cadence, order?.investmentOrderId, orderId, schemeName, userId],
  );

  const runHandoff = useCallback(async () => {
    setSubmitError(undefined);
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_CANCEL_WHATSAPP_OPENED, {
      has_user_id: Boolean(userId),
      step,
    });
    try {
      await Linking.openURL(supportWhatsAppUrl(message));
      haptics.success();
      setStep('sent');
    } catch (error) {
      logApiError(error, {
        api: 'support_whatsapp',
        flow: FLOW,
        screen: 'confirm',
        action: 'cancel_request',
        safePayload: { acknowledged: true },
      });
      setSubmitError(
        "We couldn't open WhatsApp. Check it's installed, or reach us from Help.",
      );
      haptics.error();
    }
  }, [message, step, userId]);
  const openCancellationRequest = useSubmitGuard(runHandoff);

  const runRetry = useCallback(async () => {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_CANCEL_RETRY);
    try {
      await refetch();
    } catch (error) {
      logApiError(error, {
        api: 'wealth/investment-order/details',
        flow: FLOW,
        screen: 'confirm',
        action: 'retry',
      });
    }
  }, [refetch]);
  const retry = useSubmitGuard(runRetry);

  if (step === 'sent') {
    return (
      <CancelRequestSentScreen
        onGoHome={() => router.replace(href(AppRoute.Home))}
        onReopenWhatsApp={() => void openCancellationRequest()}
      />
    );
  }

  if (!orderId) {
    return (
      <Page className="bg-bg-page">
        <FeedbackState
          actionLabel="Go back"
          description="Open this SIP again from your dashboard."
          title="SIP unavailable"
          onAction={onBack}
        />
      </Page>
    );
  }

  // Nothing below renders until the order has resolved: a cancellation request
  // is only as useful as the identifiers in it, and a half-loaded screen would
  // have to invent the figures it is missing.
  if (!order) {
    if (state.kind === 'order-error') {
      return (
        <Page className="bg-bg-page">
          <FeedbackState
            actionLabel="Retry"
            description="Check your connection and try again."
            loading={refreshing}
            title="Could not load this SIP"
            onAction={() => void retry()}
          />
        </Page>
      );
    }
    return (
      <Page className="bg-bg-page" contentClassName="gap-6">
        <CardSkeleton height={4} />
        <CardSkeleton height={12} />
        <CardSkeleton height={6} />
      </Page>
    );
  }

  return (
    <Page className="bg-bg-page" contentClassName="gap-6 py-6">
      <PageHeader
        faqPage={FAQPage.SIP_CANCEL}
        pageName="Cancel my plan"
        leftContent={<IconButton variant="back" onPress={onBack} />}
      />

      <View className="w-full gap-2">
        <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
          This action is permanent
        </Text>

        {/* Which SIP this is about. The screen is reached from a drawer that has
            already closed, so without it the figures below name no plan. */}
        <View className="w-full gap-1 rounded-xl border border-border bg-bg-card p-4">
          <Text
            className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
            numberOfLines={2}
          >
            {schemeName}
          </Text>
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            <Numerals>
              {amount == null
                ? cadence
                : `${cadence} · ${formatRupees(Math.round(amount))}`}
            </Numerals>
          </Text>
        </View>

        <View className="w-full gap-2  rounded-xl border border-border bg-bg-card p-4">
          <ConsequenceItem
            subtitle="Cannot be undone - new investments needed to restart"
            title={
              amount == null
                ? `${cadence} payments stop forever`
                : `${cadence} ${formatRupees(Math.round(amount))} payment stops forever`
            }
          />
          {projectedReturns ? (
            <>
              <Divider />
              <ConsequenceItem
                subtitle={`${formatRupees(Math.round(amount ?? 0))}/${isMonthly ? 'mo x 12' : 'day x 365'} at historical avg. Not guaranteed.`}
                title={`You'll lose potential 12-month returns: ~${projectedReturns}`}
              />
            </>
          ) : null}
          {investedValue != null ? (
            <>
              <Divider />
              <ConsequenceItem
                subtitle="Units remain invested. Withdraw any time."
                title={`${formatRupees(Math.round(investedValue))} invested stays safe`}
                tone="success"
              />
            </>
          ) : null}
        </View>

        <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
          <Numerals>
            {finalPayment
              ? `Cancellation is handled by our support team over WhatsApp. One final payment may still be deducted on ${finalPayment} while they process it.`
              : 'Cancellation is handled by our support team over WhatsApp. One final payment may still be deducted while they process it.'}
          </Numerals>
        </Text>
      </View>

      <PageFooter className="gap-4 px-4 pb-1 pt-4">
        <View className="w-full gap-4">
          <CheckboxInput
            boxClassName="h-5 w-5 rounded-[4px]"
            checked={acknowledged}
            label={
              <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
                I understand cancelling is permanent and all future debits will
                stop once support has processed this request.
              </Text>
            }
            size="md"
            onCheckedChange={setAcknowledged}
          />

          <View className="w-full gap-2">
            <Button
              // Backing out of the cancellation — navigation, not a confirm.
              size="lg"
              widthStyle="fill"
              onPress={onBack}
            >
              Keep my SIP
            </Button>

            <Pressable
              accessibilityRole="button"
              className={cn(
                'w-full items-center rounded-button border px-6 py-4',
                acknowledged
                  ? 'border-semantic-error bg-semantic-error-bg'
                  : 'border-border-input bg-bg-elevated',
              )}
              disabled={!acknowledged}
              onPress={() => {
                if (!acknowledged) return;
                // The preceding prompt owns the warning. This deliberate final
                // press only acknowledges that the action was registered.
                haptics.confirm();
                void openCancellationRequest();
              }}
              style={{ opacity: acknowledged ? 1 : 0.6 }}
            >
              <Text
                className={cn(
                  'font-mulish-bold text-mobile-button-text leading-[150%]',
                  acknowledged ? 'text-semantic-error' : 'text-text-tertiary',
                )}
              >
                Raise a cancellation request
              </Text>
            </Pressable>
            {submitError ? (
              <Text className="text-center text-mobile-secondary-text leading-[150%] text-semantic-error">
                {submitError}
              </Text>
            ) : null}
          </View>
        </View>
      </PageFooter>
    </Page>
  );
}

export default function CancelPlanScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="confirm">
      <CancelPlanFlow />
    </ErrorBoundary>
  );
}
