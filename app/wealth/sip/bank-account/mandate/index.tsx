import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { ActivityIndicator } from 'react-native';

import { MandateStateScreen } from '@/components/app/wealth/sip/bank-account/mandate/mandate-state-screen';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page } from '@/components/ui-v2/page';
import { useScreenBackHandler } from '@/hooks/shared';
import { useMandateSession } from '@/hooks/wealth/sip/bank-account/mandate';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { AppRoute } from '@/lib/routes';
import {
  MANDATE_COPY,
  MANDATE_LINK_COPY,
  MANDATE_ORDER_COPY,
} from '@/lib/wealth/mandate-copy';
import { sipLockedBackHref } from '@/lib/wealth/sip-back-routing';
import { returnToScreen } from '@/lib/wealth/sip-navigation';

const FLOW = 'wealth_mandate';

/**
 * Screen 1 of 5 — **AutoPay init**.
 *
 * Explains the one authorisation the bank needs, starts it, and waits for the
 * answer. It owns exactly two states of its own — not started, and waiting —
 * plus the recovery state for when waiting stops being worthwhile.
 *
 * Every outcome is a screen of its own, reached by `replace`:
 *   approved → success, declined → failed, order over → SIP order failed.
 * This screen never renders an outcome, which is what stopped it from being the
 * place where four states argued over one footer.
 */
function MandateInit() {
  const sipOrder = useSipInvestmentOrderRoute();
  const session = useMandateSession(sipOrder.investmentOrderId);
  const navigated = useRef(false);
  /**
   * This screen stays mounted underneath the authorisation page, and the status
   * it reads is a shared cache the page above refreshes. Without this guard a
   * status settling while the bank's page is open would `replace` *that* route.
   */
  const focused = useIsFocused();

  const { phase } = session;
  const orderRoute = sipOrder.route;

  /**
   * Leave the mandate step for *this order's* details page.
   *
   * Not the bank-account list: reaching this screen means the bank is already
   * linked, and core-server refuses to move an order's bank once a mandate
   * exists. Not a plain `back` either — this screen is entered with `replace`,
   * so a pop goes past the whole SIP flow onto whatever is beneath it.
   */
  const leave = useCallback(() => {
    returnToScreen(sipLockedBackHref(sipOrder.investmentOrderId));
  }, [sipOrder.investmentOrderId]);

  useScreenBackHandler(leave);

  // Terminal phases belong to other screens. Latched, because a `replace` takes
  // a frame and the phase can settle again underneath it.
  useEffect(() => {
    if (navigated.current || !focused) return;
    const destination =
      phase === 'order_closed'
        ? AppRoute.SipOrderFailed
        : phase === 'approved'
          ? AppRoute.SipBankAccountMandateSuccess
          : phase === 'failed'
            ? AppRoute.SipBankAccountMandateFailed
            : null;
    if (!destination) return;
    navigated.current = true;
    router.replace(orderRoute(destination));
  }, [focused, orderRoute, phase]);

  const authorize = useCallback(() => {
    session.beginAttempt();
    router.push(orderRoute(AppRoute.SipBankAccountMandateAuthorize));
  }, [orderRoute, session]);

  // After the hooks, never before them: this screen must not start AutoPay for
  // an order it cannot name.
  if (sipOrder.missingOrderId) return <SipOrderMissingState />;

  // Every terminal phase belongs to another screen and is one frame from being
  // replaced by it. Hold the spinner rather than flashing a state this screen
  // does not own.
  if (phase !== 'idle' && phase !== 'pending' && phase !== 'stalled') {
    return (
      <Page contentClassName="items-center justify-center">
        <ActivityIndicator size="large" />
      </Page>
    );
  }

  const actions =
    phase === 'stalled'
      ? [
          {
            label: 'Check again',
            onPress: () => void session.recheck(),
          },
          {
            label: 'Start AutoPay again',
            variant: 'secondary' as const,
            onPress: authorize,
          },
        ]
      : [
          {
            label:
              phase === 'pending' ? 'Open bank page again' : 'Continue to bank',
            onPress: authorize,
          },
        ];

  return (
    <MandateStateScreen
      actions={actions}
      copy={MANDATE_COPY[phase]}
      errorLine={
        session.mandate.unreadable
          ? MANDATE_LINK_COPY.statusUnreadable
          : undefined
      }
      /**
       * The order read failed — which does not block this step. A mandate is
       * created from the order's *id*, and the route already carries that;
       * nothing here needs the order body. Taking the whole screen over for this
       * read is what stranded users whose bank had just declined a mandate.
       */
      noticeLine={
        session.order.unreadable ? MANDATE_ORDER_COPY.unreadable : undefined
      }
      onBack={leave}
    />
  );
}

export default function MandateInitScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="mandate_init">
      <MandateInit />
    </ErrorBoundary>
  );
}
