import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { MandateStateScreen } from '@/components/app/wealth/sip/bank-account/mandate/mandate-state-screen';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page } from '@/components/ui-v2/page';
import { useScreenBackHandler } from '@/hooks/shared';
import {
  useMandateLink,
  useMandateSession,
} from '@/hooks/wealth/sip/bank-account/mandate';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { AppRoute } from '@/lib/routes';
import { MANDATE_COPY } from '@/lib/wealth/mandate-copy';
import { sipLockedBackHref } from '@/lib/wealth/sip-back-routing';
import { returnToScreen } from '@/lib/wealth/sip-navigation';

const FLOW = 'wealth_mandate';

/**
 * Screen 3 of 5 — **AutoPay failed**.
 *
 * The bank declined *the mandate*. That is not an order failure, and this screen
 * is the whole of that distinction made visible: the SIP order behind it is
 * untouched, still open, and still accepts another mandate. Reading a declined
 * mandate as a dead order is what put "Start a new SIP" in front of users who
 * had mistyped a UPI PIN — and taking it stacked a second order on the first.
 *
 * A fresh authorisation link is generated on arrival, without the user asking,
 * so the retry is ready the moment they are. The only thing that can send them
 * anywhere but back into AutoPay is the *order* itself ending, which is re-read
 * here because the webhook that declines a mandate is also what can cancel its
 * order.
 */
function MandateFailed() {
  const sipOrder = useSipInvestmentOrderRoute();
  const session = useMandateSession(sipOrder.investmentOrderId);
  const navigated = useRef(false);
  // Stays mounted under the authorisation page, whose status refresh lands in
  // the same cache. Only the focused screen may navigate.
  const focused = useIsFocused();

  const { phase } = session;
  const orderOpen = !session.order.closed;
  const orderRoute = sipOrder.route;

  // Generated on arrival, not on tap: the requirement is that a user who was
  // declined always has a live link waiting, and pre-fetching it also surfaces a
  // link failure while there is still a screen to report it on.
  const link = useMandateLink(sipOrder.investmentOrderId, {
    enabled: orderOpen,
  });

  /**
   * The bank's reason, held for as long as this screen is up.
   *
   * Generating the replacement link moves the mandate to CREATED, and a CREATED
   * mandate has no failure reason — so reading it live made the one useful
   * sentence on the screen disappear a second after the user arrived. What
   * happened does not stop being true because the next attempt exists.
   */
  const [declineReason, setDeclineReason] = useState<string>();
  const liveReason = session.mandate.failureReason;
  useEffect(() => {
    if (liveReason) setDeclineReason((held) => held ?? liveReason);
  }, [liveReason]);

  const leave = useCallback(() => {
    returnToScreen(sipLockedBackHref(sipOrder.investmentOrderId));
  }, [sipOrder.investmentOrderId]);

  useScreenBackHandler(leave);

  /**
   * Only two things move the user off this screen, and neither is the mandate
   * going back to CREATED.
   *
   * Generating the replacement link above *is* a new mandate server-side, so the
   * status this screen is watching flips to CREATED moments after it opens.
   * Following that into the waiting screen would yank the explanation away
   * before it had been read — and claim the user was waiting on a bank page they
   * have not opened. The declined attempt is what happened; it stays on screen
   * until the user picks what to do about it.
   */
  useEffect(() => {
    if (navigated.current || !focused) return;
    // The order is the only thing that can end the SIP.
    const destination =
      phase === 'order_closed'
        ? AppRoute.SipOrderFailed
        : phase === 'approved'
          ? AppRoute.SipBankAccountMandateSuccess
          : null;
    if (!destination) return;
    navigated.current = true;
    router.replace(orderRoute(destination));
  }, [focused, orderRoute, phase]);

  const retryAutoPay = useCallback(() => {
    session.beginAttempt();
    router.push(orderRoute(AppRoute.SipBankAccountMandateAuthorize));
  }, [orderRoute, session]);

  const chooseAnotherBank = useCallback(() => {
    // A declined mandate leaves the order's bank unlocked
    // (`assertBankCanBeChanged` only blocks CREATED/SUBMITTED/APPROVED), so
    // switching accounts is a genuine second route to a working mandate.
    router.replace(orderRoute(AppRoute.SipBankAccountSelect));
  }, [orderRoute]);

  if (sipOrder.missingOrderId) return <SipOrderMissingState />;

  if (phase === 'loading' || phase === 'order_closed' || phase === 'approved') {
    return (
      <Page contentClassName="items-center justify-center">
        <ActivityIndicator size="large" />
      </Page>
    );
  }

  return (
    <MandateStateScreen
      actions={[
        {
          label: 'Retry AutoPay',
          loading: link.loading,
          /*
            Three different things wear one label, because to the user they are
            one thing — try AutoPay again. A link that is ready goes to the bank;
            a link that failed for a reason another request could fix is
            re-requested; anything else is a stale reading of the mandate or the
            order, so both are re-read and the routing effect above decides.
          */
          onPress: !link.problem
            ? retryAutoPay
            : link.retryable
              ? () => void link.retry()
              : () => void session.recheck(),
        },
        {
          label: 'Use another bank account',
          variant: 'secondary',
          onPress: chooseAnotherBank,
        },
      ]}
      copy={MANDATE_COPY.failed}
      /**
       * The bank's own reason first — it is the most useful thing on screen —
       * and the link problem only when there is no reason to show, so the two
       * never stack into a paragraph of failure.
       */
      errorLine={declineReason ?? link.message}
      onBack={leave}
    />
  );
}

export default function MandateFailedScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="mandate_failed">
      <MandateFailed />
    </ErrorBoundary>
  );
}
