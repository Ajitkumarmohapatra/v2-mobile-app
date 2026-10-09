import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useCancelSipMutation,
  useSipCancellationReasonsQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type { CancelInvestmentOrderPayload } from '@/api/types/wealth';
import { IconButton } from '@/components/app/_shared';
import { FeedbackState } from '@/components/app/_shared/feedback-state';
import { SipCancelledScreen } from '@/components/app/wealth/sip/cancel/sip-cancelled-screen';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { TextInput } from '@/components/ui-v2/input/text-input';
import {
  Page,
  PageFooter,
  PageHeader,
  PageHeading,
} from '@/components/ui-v2/page';
import { RadioGroup, RadioGroupItem } from '@/components/ui-v2/radio-group';
import { useScreenBack, useSubmitGuard } from '@/hooks/shared';
import { errorCopy, getErrorStatus } from '@/lib/errors';
import { FAQPage } from '@/lib/faq';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import { AppRoute, href, sipCancellationRoute } from '@/lib/routes';
import { cn } from '@/lib/utils';
import {
  customReasonError,
  normalizeCustomReason,
  resolveSipCancellationReasons,
} from '@/lib/wealth/sip-cancellation-reasons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

const FLOW = 'wealth_sip_cancel';
const CANCEL_API = 'wealth/investment-order/cancel';

const CANCEL_FAILED_COPY = "We couldn't stop this plan. Please try again.";

/**
 * What to show for a cancellation that came back an error.
 *
 * The two the backend can answer with are worth naming: it rejects an order
 * that has already left `ORDER_PLACED` with a 400, and one whose purchase plan
 * it cannot find with a 404 — neither of which "please try again" describes,
 * because trying again produces the same answer.
 */
function cancelErrorCopy(error: unknown): string {
  const status = getErrorStatus(error);
  if (status === 400) {
    return 'This plan can no longer be stopped. Open it again to see where it stands.';
  }
  if (status === 404) {
    return "We couldn't find this plan. Open it again from your dashboard.";
  }
  return errorCopy(error, { api: CANCEL_API, fallback: CANCEL_FAILED_COPY });
}

/**
 * Reason step of the cancellation, and the only screen that cancels anything.
 *
 * Cancellation used to be a WhatsApp handoff — the app wrote the request out
 * and support processed it by hand. `POST /wealth/investment-order/:id/cancel`
 * now does it, so this screen collects the reason the fund house is owed and
 * sends it.
 *
 * The order is deliberately not read here. Every figure a user needs to decide
 * on has already been shown on the screen before this one, which is the only
 * way in; re-fetching would put a loading state between an acknowledged
 * cancellation and the button that performs it.
 */
function CancelReasonFlow() {
  const { sipId } = useLocalSearchParams<{ sipId?: string }>();

  const [code, setCode] = useState<string>();
  const [customReason, setCustomReason] = useState('');
  const [customError, setCustomError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();
  // `cancelled` is a step, not a route: the SIP is gone by then and pushing a
  // screen would leave the reason form behind Back, ready to be submitted again
  // against an order that no longer accepts it.
  const [cancelled, setCancelled] = useState(false);

  const cancelSip = useCancelSipMutation();
  const orderId = typeof sipId === 'string' ? sipId.trim() : '';
  const reasonsQuery = useSipCancellationReasonsQuery({
    enabled: !!orderId && !cancelled,
  });
  const { reasons, customReasonMaxLength } = useMemo(
    () => resolveSipCancellationReasons(reasonsQuery.data),
    [reasonsQuery.data],
  );
  const selectedReason = reasons.find((reason) => reason.code === code);
  const requiresCustomReason = selectedReason?.requiresCustomReason === true;
  // Core-server marks `Other` as allowing an explanation without requiring it.
  const isCustom =
    requiresCustomReason || selectedReason?.allowsCustomReason === true;
  const canSubmit = !!selectedReason && !reasonsQuery.isPending;

  // Back means keeping the SIP, so it returns to the screen that offered the
  // choice. Once cancelled there is nothing to go back to — the plan it
  // described no longer exists.
  const { onBack } = useScreenBack(
    cancelled || !orderId ? href(AppRoute.Home) : sipCancellationRoute(orderId),
  );

  const onSelect = useCallback((next: string) => {
    setCode(next);
    setSubmitError(undefined);
    // The message belongs to a field the user may have just navigated away
    // from; keeping it would leave an error under an input that is now hidden.
    setCustomError(undefined);
  }, []);

  const onChangeCustomReason = useCallback((next: string) => {
    setCustomReason(next);
    setCustomError(undefined);
    setSubmitError(undefined);
  }, []);

  const runSubmit = useCallback(async () => {
    if (!orderId || !code || !canSubmit) return;

    const reason = normalizeCustomReason(customReason, customReasonMaxLength);
    // An optional explanation may be left blank, but text that is there must
    // still pass the backend's check.
    if (isCustom && (requiresCustomReason || reason)) {
      const message = customReasonError(customReason, customReasonMaxLength);
      if (message) {
        setCustomError(message);
        haptics.error();
        return;
      }
    }
    const hasCustomReason = isCustom && !!reason;

    const payload: CancelInvestmentOrderPayload = {
      cancellationCode: code,
      ...(hasCustomReason ? { customReason: reason } : {}),
    };

    setSubmitError(undefined);
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_CANCEL_SUBMITTED, {
      reason_code: code,
      has_custom_reason: hasCustomReason,
    });

    try {
      await cancelSip.mutateAsync({ investmentOrderId: orderId, payload });
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_CANCEL_SUCCEEDED, {
        reason_code: code,
      });
      haptics.success();
      setCancelled(true);
    } catch (error) {
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_CANCEL_FAILED, {
        reason_code: code,
        status: getErrorStatus(error),
      });
      logApiError(error, {
        api: CANCEL_API,
        flow: FLOW,
        screen: 'reason',
        action: 'cancel',
        // Never the free text itself — it is whatever the user typed.
        safePayload: { reason_code: code, has_custom_reason: hasCustomReason },
      });
      setSubmitError(cancelErrorCopy(error));
      haptics.error();
    }
  }, [
    cancelSip,
    canSubmit,
    code,
    customReason,
    customReasonMaxLength,
    isCustom,
    orderId,
    requiresCustomReason,
  ]);
  const submit = useSubmitGuard(runSubmit);

  if (cancelled) {
    return (
      <SipCancelledScreen
        onGoHome={() => router.replace(href(AppRoute.Home))}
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

  return (
    <Page className="bg-bg-page" contentClassName="gap-6 py-6">
      <PageHeader
        faqPage={FAQPage.SIP_CANCEL}
        leftContent={<IconButton variant="back" onPress={onBack} />}
        pageName="Stop my plan"
      />

      <View className="w-full gap-6">
        <View className="w-full gap-2">
          <PageHeading highlightedText="stopping?" leadingText="Why are you" />
          <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
            We pass this on to the fund house with your request.
          </Text>
        </View>

        <View className="w-full gap-2">
          {!reasonsQuery.data && reasonsQuery.isPending ? (
            <ActivityIndicator accessibilityLabel="Loading reasons" />
          ) : (
            <RadioGroup
              accessibilityLabel="Reason for stopping"
              gap="sm"
              size="md"
              value={code}
              variant="card"
              onValueChange={onSelect}
            >
              {reasons.map((reason) => (
                <RadioGroupItem key={reason.code} value={reason.code}>
                  {reason.label}
                </RadioGroupItem>
              ))}
            </RadioGroup>
          )}

          {/* Sits under `Other`, which is the last option, rather than inside
              it: an input nested in the item's Pressable would hand every tap
              meant for the field back to the radio. */}
          {isCustom ? (
            <TextInput
              autoFocus
              error={customError}
              maxLength={customReasonMaxLength}
              placeholder={
                requiresCustomReason
                  ? 'Tell us what made you stop'
                  : 'Tell us what made you stop (optional)'
              }
              validation="external"
              value={customReason}
              onChangeText={onChangeCustomReason}
            />
          ) : null}
        </View>
      </View>

      {/* Same order as the screen before it — keeping the SIP on top, the
          destructive button below — so neither swaps under the user's thumb
          between the two steps of one cancellation. */}
      <PageFooter className="gap-2">
        <Button
          size="lg"
          status={cancelSip.isPending ? 'disabled' : 'default'}
          widthStyle="fill"
          onPress={onBack}
        >
          Keep my SIP
        </Button>
        <Button
          className={cn(
            'border',
            canSubmit
              ? 'border-semantic-error bg-semantic-error-bg'
              : 'border-border-input bg-bg-elevated',
          )}
          size="lg"
          status={
            cancelSip.isPending ? 'loading' : canSubmit ? 'default' : 'disabled'
          }
          textClassName={
            canSubmit ? 'text-semantic-error' : 'text-text-tertiary'
          }
          variant="custom"
          widthStyle="fill"
          onPress={() => {
            haptics.confirm();
            void submit();
          }}
        >
          Stop SIP
        </Button>
        {submitError ? (
          <Text className="text-center text-mobile-secondary-text leading-[150%] text-semantic-error">
            {submitError}
          </Text>
        ) : null}
      </PageFooter>
    </Page>
  );
}

export default function CancelReasonScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="reason">
      <CancelReasonFlow />
    </ErrorBoundary>
  );
}
