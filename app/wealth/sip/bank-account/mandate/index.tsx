import { router, useFocusEffect } from 'expo-router';
import {
  CircleAlert,
  CircleCheckBig,
  CircleX,
  ShieldCheck,
  Timer,
  type LucideIcon,
} from 'lucide-react-native';
import { useCallback, useEffect, useRef } from 'react';
import { ActivityIndicator, BackHandler, Text, View } from 'react-native';

import { IconButton } from '@/components/app/_shared';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useMandateFlow } from '@/hooks/wealth/sip/bank-account/mandate';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { cn } from '@/lib/utils';

const FLOW = 'wealth_mandate';
const HEADING_CLASS =
  'text-center font-helvetica-medium text-mobile-heading-1 leading-[32px] text-text-primary';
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
  headingLead: 'Waiting for ',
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
    headingLead: 'AutoPay ',
    headingAccent: 'approved',
    icon: CircleCheckBig,
    iconClass: 'text-semantic-success',
    iconWrapClass: 'bg-semantic-succ-bg',
  },
  declined: {
    headingLead: 'AutoPay was ',
    headingAccent: 'not approved',
    icon: CircleX,
    iconClass: 'text-semantic-error',
    iconWrapClass: 'bg-semantic-error-bg',
  },
  stalled: {
    headingLead: "Couldn't confirm ",
    headingAccent: 'AutoPay',
    icon: CircleAlert,
    iconClass: 'text-semantic-warning',
    iconWrapClass: 'bg-semantic-warn-bg',
  },
  ready: {
    headingLead: 'Set up ',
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

  const view = flow.approved
    ? STATE_VIEWS.approved
    : flow.orderClosed
      ? STATE_VIEWS.declined
      : flow.stalled
        ? STATE_VIEWS.stalled
        : flow.pending
          ? WAITING_VIEW
          : STATE_VIEWS.ready;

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
        leftContent={<IconButton variant="back" onPress={flow.leave} />}
      />

      <Text className={HEADING_CLASS}>
        <Text className="font-helvetica-bold text-text-primary">
          {view.headingLead}
        </Text>
        <Text className="font-helvetica-bold-italic text-brand-secondary">
          {view.headingAccent}
        </Text>
      </Text>

      {/*
        The screen is one state, not a list of facts — so it is centred on the
        mark for that state, with the explanation under it. The copy used to sit
        in a card at the top of an otherwise empty page, which read as a stray
        notification rather than the step the user is on.
      */}
      <View className="w-full flex-1 items-center justify-center gap-space-24">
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

        <Text className="w-full text-center font-helvetica text-mobile-body-text leading-[20px] text-text-secondary">
          {body}
        </Text>

        {flow.error ? (
          <Text className="w-full text-center font-helvetica text-mobile-secondary-text leading-[16px] text-semantic-error">
            {flow.error}
          </Text>
        ) : null}
      </View>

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

          {/*
            Asks for a *new* authorization link rather than re-pushing the old
            one: the bank's token is single-use, so the stored link is already
            dead by the time this button is on screen.
          */}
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
