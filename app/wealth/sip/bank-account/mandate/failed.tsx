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
import { MANDATE_COPY } from '@/lib/wealth/mandate-copy';
import { sipLockedBackHref } from '@/lib/wealth/sip-back-routing';
import { returnToScreen } from '@/lib/wealth/sip-navigation';
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

const FLOW = 'wealth_mandate';

function MandateFailed() {
  const sipOrder = useSipInvestmentOrderRoute({ fallbackToContext: true });
  const session = useMandateSession(sipOrder.investmentOrderId);
  // Display only — the account the declined attempt was raised against, so the
  // retry below names the same one the user is about to approve from again.
  const bank = useMandateBank(sipOrder.investmentOrderId);
  const navigated = useRef(false);
  const focused = useIsFocused();

  const { phase } = session;
  const orderRoute = sipOrder.route;

  // Held from the first reason seen: the live one clears once a retry starts,
  // and the copy must keep naming why the last attempt was declined.
  const liveReason = session.mandate.failureReason;
  const [declineReason, setDeclineReason] = useState(liveReason);
  if (liveReason && declineReason === undefined) setDeclineReason(liveReason);

  const leave = useCallback(() => {
    returnToScreen(sipLockedBackHref(sipOrder.investmentOrderId));
  }, [sipOrder.investmentOrderId]);

  useScreenBackHandler(leave);

  useEffect(() => {
    if (navigated.current || !focused) return;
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
    router.navigate(orderRoute(AppRoute.SipBankAccountMandateAuthorize));
  }, [orderRoute, session]);

  const chooseAnotherBank = useCallback(() => {
    router.replace(orderRoute(AppRoute.SipBankAccountSelect));
  }, [orderRoute]);

  if (sipOrder.missingOrderId) return <SipOrderMissingState />;

  /*
    Every phase but this screen's own belongs elsewhere and is one frame from
    replacing this route, so it waits under its skeleton rather than naming a
    state it does not own — in the same page, never a page of its own.
  */
  const settled = !(
    phase === 'loading' ||
    phase === 'order_closed' ||
    phase === 'approved'
  );

  return (
    <MandateStateScreen
      actions={
        settled
          ? [
              {
                label: 'Retry AutoPay',
                onPress: retryAutoPay,
              },
              {
                label: 'Use another bank account',
                variant: 'secondary',
                onPress: chooseAnotherBank,
              },
            ]
          : []
      }
      phase="failed"
      bank={bank}
      copy={settled ? MANDATE_COPY.failed : undefined}
      loading={!settled}
      errorLine={settled ? declineReason : undefined}
      faqPage={FAQPage.MANDATE_FAILED}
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
