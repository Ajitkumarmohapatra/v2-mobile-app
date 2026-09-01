import { AppRoute, href, verifyEmailRoute } from '@/lib/routes';
import {
  resolveOnboardingStep,
  type OnboardingStep,
  type OnboardingStepFacts,
} from '@/lib/signup/onboarding-step-policy';
import { sipSetupRoute } from '@/lib/wealth/sip-order-route';
import type { Href } from 'expo-router';

export {
  isPanNameRepair,
  resolveOnboardingStep,
  type OnboardingRoutingProfileFacts,
  type OnboardingStep,
} from '@/lib/signup/onboarding-step-policy';

/** The evidence the resolver reads. Route building adds nothing to it. */
export type OnboardingContext = OnboardingStepFacts;

const STEP_ROUTES: Record<OnboardingStep, Href> = {
  mobile: href(AppRoute.SignupVerifyMobile),
  amount: href(AppRoute.SipCreate),
  pan: href(AppRoute.SignupPanDetails),
  // Email hands off to bank setup, the next step of the first investment.
  email: verifyEmailRoute({ redirect: href(AppRoute.WealthBankAccountAdd) }),
  // With no accounts on file there is nothing to select, so send them to the
  // screen that adds one rather than to an empty list.
  bank: href(AppRoute.WealthBankAccountAdd),
  done: href(AppRoute.Home),
};

/**
 * Steps that only exist because an investment order is already open, and which
 * therefore have to be told *which* order.
 *
 * The amount screen is not one of them: it is the step that *creates* the
 * order, and handing it an existing ID is what turned a new SIP into an edit of
 * the previous one. It resumes an order only when the route says so explicitly.
 */
const ORDER_SCOPED_STEPS = new Set<OnboardingStep>(['pan', 'email', 'bank']);

/**
 * Every step the gate can route to inside the flow itself.
 *
 * All four are first-investment by construction: `resolveOnboardingStep` only
 * returns them for an account that is not yet complete, and an account is
 * complete exactly once it has finished its first investment's identity work
 * and linked a bank. So the marker is stamped on unconditionally here rather
 * than threaded in by each caller, which is what keeps the bar seven rungs long
 * from the amount screen all the way to payment.
 */
const JOURNEY_SCOPED_STEPS = new Set<OnboardingStep>([
  'amount',
  'pan',
  'email',
  'bank',
]);

export interface StepRouteOptions {
  investmentOrderId?: string | null;
}

export function stepToRoute(
  step: OnboardingStep | null,
  options?: StepRouteOptions,
): Href | null {
  if (!step) return null;
  const base = STEP_ROUTES[step];
  const journey = JOURNEY_SCOPED_STEPS.has(step)
    ? ('first-investment' as const)
    : undefined;
  const orderId = options?.investmentOrderId?.trim();
  const scopedOrderId = orderId && ORDER_SCOPED_STEPS.has(step) ? orderId : '';

  // Email carries the order and journey into its own screen *and* into the bank
  // screen it hands off to, so neither survives only until the OTP round-trip.
  if (step === 'email' && scopedOrderId) {
    return sipSetupRoute(
      String(
        verifyEmailRoute({
          redirect: sipSetupRoute(
            String(href(AppRoute.WealthBankAccountAdd)),
            scopedOrderId,
            journey,
          ),
        }),
      ),
      scopedOrderId,
      journey,
    );
  }

  return sipSetupRoute(String(base), scopedOrderId, journey);
}

/** Convenience: resolve straight to the route the user belongs on. */
export function resolveOnboardingRoute(ctx: OnboardingContext): Href | null {
  return stepToRoute(resolveOnboardingStep(ctx), {
    investmentOrderId: ctx.investmentOrderId,
  });
}

/**
 * The route for a context the caller is about to make true.
 *
 * A screen that has just written something the gate reads — created the
 * investment order, verified the email — knows the answer before any query
 * does. Resolving with that fact folded in keeps the destination decided by the
 * same rule as everywhere else, instead of the caller hardcoding a next screen
 * that then disagrees with the gate and bounces the user back.
 */
export function resolveOnboardingRouteWith(
  ctx: OnboardingContext,
  overrides: Partial<OnboardingContext>,
): Href | null {
  return resolveOnboardingRoute({ ...ctx, ...overrides });
}
