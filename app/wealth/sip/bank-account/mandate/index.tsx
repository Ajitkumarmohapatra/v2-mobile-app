import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { BackHandler, Text, View } from 'react-native';

import { IconButton } from '@/components/app/_shared';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useMandateFlow } from '@/hooks/wealth/sip/bank-account/mandate';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';

const FLOW = 'wealth_mandate';

function Mandate() {
  const sipOrder = useSipInvestmentOrderRoute();
  const flow = useMandateFlow(sipOrder.investmentOrderId);
  const navigated = useRef(false);
  const leave = flow.leave;
  const approved = flow.approved;

  // Android hardware back must reach the same place as the header button.
  // The default pop leaves the SIP flow entirely: this screen replaced the
  // account list, so there is no valid step beneath it to pop back onto.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          // Approved: the forward transition is already scheduled, so back
          // would yank the user out of a step that just succeeded.
          if (approved) return true;
          leave();
          return true;
        },
      );
      return () => subscription.remove();
    }, [approved, leave]),
  );

  useEffect(() => {
    const next = flow.nextRoute;
    if (!next || navigated.current) return;
    const timer = setTimeout(() => {
      // Latch inside the timer: the route can resolve, clear and resolve again
      // while the KYC gate settles, and two replaces mid-transition tear down
      // the screen underneath itself.
      if (navigated.current) return;
      navigated.current = true;
      router.replace(next);
    }, 1200);
    return () => clearTimeout(timer);
  }, [flow.nextRoute]);

  const heading = flow.approved
    ? 'AutoPay approved'
    : flow.orderClosed
      ? 'AutoPay was not approved'
      : flow.stalled
        ? "Couldn't confirm AutoPay"
        : flow.pending
          ? 'Waiting for bank confirmation'
          : 'Create your SIP AutoPay mandate';

  const body = flow.orderClosed
    ? // A declined mandate closes the investment order server-side, so this
      // SIP cannot be retried — only replaced.
      flow.failureReason
      ? `${flow.failureReason} This SIP was cancelled, so start a new one to try again.`
      : 'Your bank did not approve AutoPay, so this SIP was cancelled. Start a new SIP to try again.'
    : (flow.failureReason ??
      (flow.pending
        ? 'Complete the authorization with your bank. We keep checking securely — closing the bank page does not mark it done.'
        : 'Your bank authorizes recurring SIP payments. Closing the bank page does not mark it successful.'));

  const showCta =
    !flow.orderClosed &&
    ((!flow.approved && !flow.pending) || Boolean(flow.error));

  // After the hooks, never before them: this screen must not create a mandate
  // for an order it cannot name.
  if (sipOrder.missingOrderId) return <SipOrderMissingState />;

  return (
    <Page contentClassName="gap-space-24">
      <PageHeader
        pageName="Set up AutoPay"
        leftContent={<IconButton variant="back" onPress={flow.leave} />}
      />

      {flow.loading ? (
        <CardSkeleton height={10} />
      ) : (
        <View className="gap-space-12 rounded-small-card bg-bg-card p-space-24">
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-primary',
            })}
          >
            {heading}
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-secondary',
            })}
          >
            {body}
          </Text>
        </View>
      )}

      {flow.error ? (
        <Text
          className={textStyleClassName(mobileTextStyles.secondary, {
            colorClass: 'text-semantic-error',
          })}
        >
          {flow.error}
        </Text>
      ) : null}

      {/*
        The footer is never empty. While the bank has not answered, the way
        forward is the authorization page the user closed — not a second
        mandate — and there is always a way back out of the step.
      */}
      <PageFooter>
        <View className="w-full gap-space-8">
          {/*
            A declined mandate takes its investment order with it server-side,
            so "Retry" here could only ever 404 against a cancelled order. The
            honest — and only working — action is a fresh SIP.
          */}
          {flow.orderClosed ? (
            <Button size="lg" widthStyle="fill" onPress={flow.startAgain}>
              Start a new SIP
            </Button>
          ) : null}

          {showCta ? (
            <Button
              size="lg"
              status={flow.loading ? 'loading' : 'default'}
              widthStyle="fill"
              onPress={() => void flow.retry()}
            >
              {flow.error ? 'Retry' : 'Continue to bank'}
            </Button>
          ) : null}

          {flow.pending && flow.canReopen ? (
            <Button
              size="lg"
              variant="secondary"
              widthStyle="fill"
              onPress={flow.reopen}
            >
              Open bank page again
            </Button>
          ) : null}

          {/* No "use a different bank account": the bank is linked to this
              order and cannot be moved once a mandate exists. The way out is
              this SIP's own page, where it can be cancelled and started again. */}
          {!flow.approved ? (
            <Button
              size="lg"
              variant="ghost"
              widthStyle="fill"
              onPress={flow.leave}
            >
              {flow.orderClosed ? 'Back to home' : 'Back to this SIP'}
            </Button>
          ) : null}
        </View>
      </PageFooter>
    </Page>
  );
}

export default function MandateScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="mandate">
      <Mandate />
    </ErrorBoundary>
  );
}
