import { MandateStateScreen } from '@/components/app/wealth/sip/bank-account/mandate/mandate-state-screen';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useScreenBackHandler } from '@/hooks/shared';
import {
  useMandateBank,
  useMandateSession,
} from '@/hooks/wealth/sip/bank-account/mandate';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { FAQPage } from '@/lib/faq';
import { AppRoute } from '@/lib/routes';
import {
  MANDATE_COPY,
  MANDATE_LINK_COPY,
  MANDATE_ORDER_COPY,
  MANDATE_SETUP_CHARGE,
} from '@/lib/wealth/mandate-copy';
import { sipLockedBackHref } from '@/lib/wealth/sip-back-routing';
import { returnToScreen } from '@/lib/wealth/sip-navigation';
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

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
  const sipOrder = useSipInvestmentOrderRoute({ fallbackToContext: true });
  const session = useMandateSession(sipOrder.investmentOrderId);
  // Display only. Reads the same cached order and account list the step before
  // this one filled, and renders nothing when either is unavailable.
  const bank = useMandateBank(sipOrder.investmentOrderId);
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
    router.navigate(orderRoute(AppRoute.SipBankAccountMandateAuthorize));
  }, [orderRoute, session]);

  const [checking, setChecking] = useState(false);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const checkAgain = useCallback(async () => {
    setChecking(true);
    try {
      await session.recheck();
      setCheckedAt(Date.now());
    } finally {
      setChecking(false);
    }
  }, [session]);

  // After the hooks, never before them: this screen must not start AutoPay for
  // an order it cannot name.
  if (sipOrder.missingOrderId) return <SipOrderMissingState />;

  /*
    The three states this screen owns, or nothing.

    Every other phase belongs to another screen and is one frame from being
    replaced by it, so this screen holds its skeleton rather than naming a state
    it does not own. Rendered through the same `MandateStateScreen` either way —
    returning a page of its own for the wait is what remounted the whole frame
    the instant a read settled.
  */
  const ownedPhase =
    phase === 'idle' || phase === 'pending' || phase === 'stalled'
      ? phase
      : null;

  const actions =
    ownedPhase === 'stalled'
      ? [
          {
            label: 'Check again',
            loading: checking,
            onPress: () => void checkAgain(),
          },
          {
            label: 'Start AutoPay again',
            variant: 'secondary' as const,
            onPress: authorize,
          },
        ]
      : ownedPhase
        ? [
            {
              label:
                ownedPhase === 'pending'
                  ? 'Open bank page again'
                  : `Pay ${MANDATE_SETUP_CHARGE} with UPI app`,
              onPress: authorize,
            },
          ]
        : [];

  return (
    <MandateStateScreen
      actions={actions}
      bank={bank}
      copy={ownedPhase ? MANDATE_COPY[ownedPhase] : undefined}
      loading={!ownedPhase}
      errorLine={
        session.mandate.unreadable
          ? MANDATE_LINK_COPY.statusUnreadable
          : undefined
      }
      noticeLine={
        checkedAt && phase === 'stalled'
          ? "Checked just now — your bank still hasn't confirmed AutoPay. You can start the authorisation again."
          : session.order.unreadable
            ? MANDATE_ORDER_COPY.unreadable
            : undefined
      }
      faqPage={FAQPage.MANDATE_INIT}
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
