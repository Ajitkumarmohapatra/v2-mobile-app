import { router } from 'expo-router';
import {
  CircleAlert,
  CircleCheckBig,
  CircleX,
  ShieldCheck,
  Timer,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { IconButton } from '@/components/app/_shared';
import { InvestmentFailedScreen } from '@/components/app/wealth/sip/consent/failure-screen';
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
import { useMandateFlow } from '@/hooks/wealth/sip/bank-account/mandate';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { cn } from '@/lib/utils';

const FLOW = 'wealth_mandate';
const ORDER_UNREADABLE_NOTICE =
  "We couldn't load this SIP's details right now. That only hides its figures — AutoPay can still be set up.";
/** Big enough to be the thing the eye lands on, per the empty-ish layout. */
const STATE_ICON_SIZE = 72;

/**
 * How each state of the mandate reads.
 *
 * The heading is split so the second half can carry the accent — the same
 * two-tone treatment the rest of the SIP flow uses — and each state gets the
 * icon that matches its outcome rather than one decorative mark for all of them.
 */
interface MandateStateView {
  headingLead: string;
  headingAccent: string;
  icon: LucideIcon;
  iconClass: string;
  iconWrapClass: string;
}

const WAITING_VIEW: MandateStateView = {
  headingLead: 'Waiting for',
  headingAccent: 'your bank',
  icon: Timer,
  iconClass: 'text-brand-secondary',
  iconWrapClass: 'bg-bg-card',
};

const STATE_VIEWS: Record<
  'approved' | 'declined' | 'stalled' | 'ready',
  MandateStateView
> = {
  approved: {
    headingLead: 'AutoPay',
    headingAccent: 'approved',
    icon: CircleCheckBig,
    iconClass: 'text-semantic-success',
    iconWrapClass: 'bg-semantic-succ-bg',
  },
  declined: {
    headingLead: 'AutoPay was',
    headingAccent: 'not approved',
    icon: CircleX,
    iconClass: 'text-semantic-error',
    iconWrapClass: 'bg-semantic-error-bg',
  },
  stalled: {
    headingLead: "Couldn't confirm",
    headingAccent: 'AutoPay',
    icon: CircleAlert,
    iconClass: 'text-semantic-warning',
    iconWrapClass: 'bg-semantic-warn-bg',
  },
  ready: {
    headingLead: 'Set up',
    headingAccent: 'AutoPay',
    icon: ShieldCheck,
    iconClass: 'text-brand-secondary',
    iconWrapClass: 'bg-bg-card',
  },
};

function Mandate() {
  const sipOrder = useSipInvestmentOrderRoute();
  const flow = useMandateFlow(sipOrder.investmentOrderId);
  const navigated = useRef(false);
  const leave = flow.leave;
  const approved = flow.approved;

  // An approved mandate is the point of no return for this step: back is
  // swallowed rather than dropped through to the OS, which would close the app.
  useScreenBackHandler(approved ? null : leave);

  useEffect(() => {
    const next = flow.nextRoute;
    if (!next || navigated.current) return;
    const timer = setTimeout(() => {
      if (navigated.current) return;
      navigated.current = true;
      router.replace(next);
    }, 1200);
    return () => clearTimeout(timer);
  }, [flow.nextRoute]);

  const view = flow.approved
    ? STATE_VIEWS.approved
    : flow.canRetryMandate
      ? STATE_VIEWS.declined
      : flow.stalled
        ? STATE_VIEWS.stalled
        : flow.pending
          ? WAITING_VIEW
          : STATE_VIEWS.ready;

  // A closed order never reaches here — it is a screen of its own, below — so
  // the only failure this copy has to describe is a mandate that can be retried.
  const body = flow.canRetryMandate
    ? flow.failureReason
      ? `${flow.failureReason} Your SIP is still open, so you can try AutoPay again on it.`
      : 'Your bank did not approve AutoPay. Your SIP is still open, so you can try AutoPay again on it.'
    : (flow.failureReason ??
      (flow.pending
        ? 'Complete the authorization with your bank. We keep checking securely — closing the bank page does not mark it done.'
        : 'Your bank authorizes recurring SIP payments. Closing the bank page does not mark it successful.'));

  const showCta =
    !flow.canRetryMandate &&
    !flow.pending &&
    (!flow.approved || Boolean(flow.error));

  const errorLine =
    flow.error && flow.error !== body && !body.includes(flow.error)
      ? flow.error
      : undefined;

  /**
   * The order read failed — which does not block this step.
   *
   * A mandate is created from the order's *id*, and the route already carries
   * that; nothing on this screen needs the order body. Only `orderClosed` above
   * does, and an unreadable order is not a closed one. Taking the whole screen
   * over for this read is what stranded users whose bank had just declined a
   * mandate: the only control left refetched the same failing order, so the one
   * action that fixes it — a fresh mandate on an order that is still open — was
   * never reachable. `POST mandate/url` is the authority on whether this order
   * still accepts one, and `useMandateFlow` closes the screen on its 404 if it
   * does not.
   */
  const orderUnreadable = sipOrder.orderQuery.isError;

  // After the hooks, never before them: this screen must not create a mandate
  // for an order it cannot name.
  if (sipOrder.missingOrderId) return <SipOrderMissingState />;
  if (sipOrder.orderQuery.isLoading && !sipOrder.order) {
    return (
      <Page contentClassName="items-center justify-center">
        <ActivityIndicator size="large" />
      </Page>
    );
  }
  /**
   * The order itself is over — the one case a fresh SIP is the answer.
   *
   * Decided by `GET /investment-order/:id`, re-read on the way back from the
   * bank page, and never by the mandate's own status: a mistyped UPI PIN kills
   * an authorization attempt, not the SIP behind it. This is the same terminal
   * screen the consent step shows, so a dead order reads identically wherever
   * the user meets it — figures, likely causes, and a way to start again.
   */
  if (flow.orderClosed) {
    return (
      <InvestmentFailedScreen
        cancelled={flow.orderCancelled}
        investmentOrderId={sipOrder.investmentOrderId}
      />
    );
  }
  return (
    <Page contentClassName="gap-6">
      <PageHeader
        leftContent={<IconButton variant="back" onPress={flow.leave} />}
      />

      <PageHeading
        className="text-center"
        highlightedText={view.headingAccent}
        leadingText={view.headingLead}
      />
      <View className="w-full flex-1 items-center justify-center gap-6">
        <View
          className={cn(
            'size-[120px] items-center justify-center rounded-full',
            view.iconWrapClass,
          )}
        >
          {flow.loading ? (
            <ActivityIndicator size="large" />
          ) : (
            <NativeWindLucideIcon
              className={view.iconClass}
              icon={view.icon}
              size={STATE_ICON_SIZE}
              strokeWidth={1.5}
            />
          )}
        </View>

        <Text className="w-full text-center font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          {body}
        </Text>

        {errorLine ? (
          <Text className="w-full text-center font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
            {errorLine}
          </Text>
        ) : null}

        {orderUnreadable ? (
          <Text className="w-full text-center font-mulish text-mobile-secondary-text leading-[150%] text-text-tertiary">
            {ORDER_UNREADABLE_NOTICE}
          </Text>
        ) : null}
      </View>

      {/*
        The footer is never empty. While the bank has not answered, the way
        forward is the authorization page the user closed — not a second
        mandate — and there is always a way back out of the step.
      */}
      <PageFooter>
        <View className="w-full gap-2">
          {flow.canRetryMandate ? (
            <>
              <Button
                size="lg"
                status={flow.loading ? 'loading' : 'default'}
                widthStyle="fill"
                onPress={() => void flow.retry()}
              >
                Retry AutoPay
              </Button>
            </>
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
              status={flow.loading ? 'loading' : 'default'}
              variant="secondary"
              widthStyle="fill"
              onPress={() => void flow.reopen()}
            >
              Open bank page again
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
