import { router, type Href } from 'expo-router';

import { AppRoute, href, sipDetailsRoute } from '@/lib/routes';
import {
  useInvestmentOrderFlowStore,
  useWealthConsentPaymentStore,
  useWealthKycSessionStore,
  useWealthMandateSessionStore,
} from '@/store/wealth';

import { sipInvestmentOrderRoute } from './sip-order-route';

export {
  normalizeInvestmentOrderIdParam,
  SIP_INVESTMENT_ORDER_QUERY_PARAM,
  sipInvestmentOrderRoute,
} from './sip-order-route';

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

/**
 * Go back to a screen the user has already been on, without stacking a second
 * copy of it.
 *
 * `replace` swaps only the topmost entry. Backing out of a step that was opened
 * *from* the details page therefore left two details entries on the stack, one
 * on top of the other, and the first Back popped onto a screen identical to the
 * one being left — so Back read as a dead button and Home took two presses.
 *
 * `dismissTo` pops back to the entry that is already there, and falls back to
 * replacing the current screen when there is none, which is what the fresh
 * flow needs.
 */
export function returnToScreen(target: Href): void {
  if (router.canDismiss()) {
    router.dismissTo(target);
    return;
  }
  router.replace(target);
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
