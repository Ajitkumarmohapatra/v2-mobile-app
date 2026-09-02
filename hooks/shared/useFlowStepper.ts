import {
  SIP_SETUP_JOURNEY_PARAM,
  parseSipSetupJourneyParam,
  type SipSetupOrderKind,
} from '@/lib/navigation/flow-step-policy';
import {
  resolveStepperPosition,
  type StepperPosition,
} from '@/lib/navigation/flow-steps';
import { normalizeInvestmentOrderIdParam } from '@/lib/wealth/sip-order-route';
import {
  isSipOrderContextFresh,
  useInvestmentOrderFlowStore,
  useWealthSipContextStore,
} from '@/store/wealth';
import { useLocalSearchParams, usePathname } from 'expo-router';

export function useFlowStepper(): StepperPosition | null {
  const pathname = usePathname();
  const params = useLocalSearchParams();
  const context = useWealthSipContextStore((state) => state.context);
  const draft = useInvestmentOrderFlowStore((state) => state.draft);

  /**
   * Repair a journey the route lost, but only for the order that owns it.
   *
   * Payment and DigiLocker hand the app back on URLs core-server owns, and
   * those carry `investmentOrderId` and nothing else — so a user seven steps
   * into their first investment would return from the bank to a five-step bar.
   * Matching on the exact order id is the whole guarantee: a different order, or
   * a context left over from a previous run, recovers nothing and the bar falls
   * back to the shorter ladder rather than overstating where the user is.
   *
   * Only the *presentation* is repaired here. Nothing about routing or order
   * ownership reads this.
   */
  const routeJourney = parseSipSetupJourneyParam(
    params[SIP_SETUP_JOURNEY_PARAM] as string | string[] | undefined,
  );
  const routeOrderId = normalizeInvestmentOrderIdParam(
    params.investmentOrderId as string | string[] | undefined,
  );
  const rememberedJourney =
    !routeJourney &&
    routeOrderId &&
    isSipOrderContextFresh(context) &&
    context.investmentOrderId?.trim() === routeOrderId
      ? (context.setupJourney ?? undefined)
      : undefined;

  /**
   * Recurring or one-time, read from the draft rather than fetched.
   *
   * Only the consent rung needs it, and the bar has to be right at first paint,
   * so this reads the persisted draft the amount screen already writes — no
   * query, no await, no flash. Matched on the order id so a draft left over from
   * a previous order cannot answer for this one; unmatched falls through to the
   * recurring default, which can only be one rung off and never backwards.
   */
  const orderKind: SipSetupOrderKind | undefined =
    routeOrderId && draft?.investmentOrderId === routeOrderId
      ? draft.systematic
        ? 'systematic'
        : 'lumpsum'
      : undefined;

  return resolveStepperPosition(
    pathname,
    rememberedJourney
      ? { ...params, [SIP_SETUP_JOURNEY_PARAM]: rememberedJourney }
      : params,
    orderKind,
  );
}
