import { router, type Href } from 'expo-router';

import { AppRoute, href, sipDetailsRoute } from '@/lib/routes';
import {
  useInvestmentOrderFlowStore,
  useWealthConsentPaymentStore,
  useWealthKycSessionStore,
  useWealthMandateSessionStore,
} from '@/store/wealth';

import { sipInvestmentOrderRoute } from './sip-order-route';

/** Re-exported so SIP callers keep one navigation import. */
export { returnToScreen } from '@/lib/navigation/back-routing';

export {
  normalizeInvestmentOrderIdParam,
  SIP_INVESTMENT_ORDER_QUERY_PARAM,
  sipInvestmentOrderRoute,
} from './sip-order-route';

/**
 * Whether Back may stay on this order's screens.
 *
 * Every order-scoped screen reads the same order back by ID, so once that read
 * has failed, routing Back into another one of them only hands the user a
 * second copy of the same error — which is how leaving the bank step landed on
 * "Couldn't load this SIP" with nothing to do there but press Back again.
 */
export function canReturnToOrderScreen(input: {
  investmentOrderId: string;
  orderLoaded: boolean;
  orderError: boolean;
}): boolean {
  return (
    Boolean(input.investmentOrderId) && (input.orderLoaded || !input.orderError)
  );
}

/**
 * Drop every scrap of state that belongs to *an* investment order.
 *
 * The draft alone was not enough: a mandate session or a consent-payment
 * session left over from the previous order carries that order's ID too, and a
 * KYC `returnTo` points back into its flow. Clearing only the draft left those
 * behind to resurface against the new SIP.
 *
 * User-level KYC truth (`nextStep`, `completedSteps`, `missingFields`) is
 * deliberately preserved — it belongs to the person, not to the order.
 */
export function resetSipDraftForNewOrder(): void {
  useInvestmentOrderFlowStore.getState().clearInvestmentOrderFlow();
  useWealthMandateSessionStore.getState().resetMandateSession();
  useWealthConsentPaymentStore.getState().resetConsentPaymentSession();
  useWealthKycSessionStore.getState().setKycSession({
    returnTo: null,
    redirectUrl: null,
    awaitingExternalReturn: false,
  });
}

/**
 * How long a second "start a new SIP" tap is ignored for.
 *
 * Router pushes are async, so two quick taps used to stack two amount screens —
 * and each one can create its own investment order. There is no server-side
 * idempotency key to fall back on, so this latch is the only thing standing
 * between a double tap and two duplicate orders.
 */
const START_NEW_SIP_LATCH_MS = 1000;
let lastStartNewSipAt = 0;

/**
 * The one way into a brand-new SIP: no order ID in the route and no order-scoped
 * state left behind, so the amount screen can only create.
 */
export function startNewSip(): void {
  const now = Date.now();
  if (now - lastStartNewSipAt < START_NEW_SIP_LATCH_MS) return;
  lastStartNewSipAt = now;

  resetSipDraftForNewOrder();
  router.push(href(AppRoute.SipCreate));
}

/** The status hub for one exact order. */
export function openSipDetails(investmentOrderId: string): void {
  router.push(sipDetailsRoute(investmentOrderId));
}

/** Resume one exact order at its next step, always carrying its own identity. */
export function continueSip(
  investmentOrderId: string,
  route: string | Href,
): void {
  router.push(sipInvestmentOrderRoute(String(route), investmentOrderId));
}
