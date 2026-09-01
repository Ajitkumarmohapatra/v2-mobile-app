import { AppRoute, href, sipDetailsRoute } from '@/lib/routes';
import {
  clearSipOrderContext,
  readSipOrderJourney,
  useInvestmentOrderFlowStore,
  useWealthConsentPaymentStore,
  useWealthKycSessionStore,
  useWealthMandateSessionStore,
} from '@/store/wealth';
import { router, type Href } from 'expo-router';
import { sipSetupRoute } from './sip-order-route';

/** Re-exported so SIP callers keep one navigation import. */
export { returnToScreen } from '@/lib/navigation/back-routing';

export {
  normalizeInvestmentOrderIdParam,
  parseSipSetupJourneyParam,
  SIP_INVESTMENT_ORDER_QUERY_PARAM,
  SIP_SETUP_JOURNEY_PARAM,
  sipInvestmentOrderRoute,
  sipSetupRoute,
  type SipSetupJourney,
} from './sip-order-route';

/**
 * An order-scoped route built by a caller that has the order but not the run.
 *
 * Most screens carry both, because they resolve them together through
 * {@link useSipInvestmentOrderRoute} and hand both on. The ones that do not are
 * the imperative hand-offs — the AutoPay page closing itself, the KYC flow
 * pushing to DigiLocker or the signature — which are handed an id and nothing
 * else. Reading the run back off the setup context for *that exact id* keeps
 * their URLs as complete as everyone else's, so the progress bar does not have
 * to reconstruct it on arrival.
 */
export function sipOrderScopedRoute(
  route: string,
  investmentOrderId: string,
): Href {
  return sipSetupRoute(
    route,
    investmentOrderId,
    readSipOrderJourney(investmentOrderId),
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
  // The remembered setup context names the *previous* order. A new SIP must not
  // inherit it — that is the whole reason the fallback is scoped and cleared.
  clearSipOrderContext();
  useWealthKycSessionStore.getState().setKycSession({
    returnTo: null,
    redirectUrl: null,
    awaitingExternalReturn: false,
    journeyCompleted: false,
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
  router.push(sipOrderScopedRoute(String(route), investmentOrderId));
}
