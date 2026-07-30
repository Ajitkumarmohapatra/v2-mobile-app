import type { User } from '@/api/types/user.types';
import { AppRoute, href, verifyEmailRoute } from '@/lib/routes';
import type { SignupProductInterest } from '@/lib/signup/intent';
import { sipInvestmentOrderRoute } from '@/lib/wealth/sip-order-route';
import type { Href } from 'expo-router';

/**
 * The post-login / onboarding gate.
 *
 * One rule, evaluated in order, for every screen after mobile OTP:
 *
 *   no first name          → name
 *   no product interest    → intent
 *   invest + no SIP order  → amount
 *   no verified PAN        → PAN
 *   no verified email      → email
 *   no bank account        → bank
 *   otherwise              → home
 *
 * Everything it reads is server truth (the user, the lead, the user's bank
 * accounts), because local stores go stale the moment a user switches device
 * or reinstalls — and a stale answer here sends someone back through steps
 * they have already finished.
 *
 * Steps beyond bank setup (mandate, KYC gate, invest confirmation) depend on
 * per-order state, so they stay with the flows that already query it —
 * `useMandateFlow` owns the KYC gate.
 */

const hasText = (value: string | null | undefined): boolean =>
  Boolean(value?.trim());

export interface OnboardingContext {
  user: Pick<
    User,
    'firstName' | 'panNumber' | 'isPanVerified' | 'email' | 'isEmailVerified'
  > | null;
  /** `productInterest` from the lead. Undefined when the lead is unknown. */
  productInterest: SignupProductInterest | null | undefined;
  /** How many bank accounts the user has on file. */
  bankAccountCount: number;
  /** Existing server-side SIP orders; only relevant for invest onboarding. */
  investmentOrderCount: number;
  /**
   * The exact order the remaining invest steps belong to, resolved from the
   * server. Null when there is none, or when more than one is in setup and the
   * gate therefore cannot say which one this user is mid-way through.
   */
  investmentOrderId?: string | null;
}

export type OnboardingStep =
  'name' | 'intent' | 'invest-amount' | 'pan' | 'email' | 'bank' | 'done';

/** Which step the user still owes us, by the rule above. */
export function resolveOnboardingStep(ctx: OnboardingContext): OnboardingStep {
  const { user, productInterest, bankAccountCount, investmentOrderCount } = ctx;
  const panVerified = hasText(user?.panNumber) && Boolean(user?.isPanVerified);

  if (!hasText(user?.firstName)) return 'name';
  if (!hasText(productInterest)) return 'intent';
  if (
    productInterest === 'invest' &&
    !panVerified &&
    investmentOrderCount <= 0
  ) {
    return 'invest-amount';
  }
  if (!panVerified) return 'pan';
  if (!hasText(user?.email) || !user?.isEmailVerified) return 'email';
  if (bankAccountCount <= 0) return 'bank';
  return 'done';
}

const STEP_ROUTES: Record<OnboardingStep, Href> = {
  name: href(AppRoute.SignupName),
  intent: href(AppRoute.SignupIntent),
  'invest-amount': href(AppRoute.SipCreate),
  pan: href(AppRoute.SignupPanDetails),
  // Email hands off to bank setup, the next step for both product interests.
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
 * `invest-amount` is deliberately excluded: it is the step that creates the
 * order, and handing it an existing ID is what turned a new SIP into an edit of
 * the previous one.
 */
const ORDER_SCOPED_STEPS = new Set<OnboardingStep>(['pan', 'email', 'bank']);

export function stepToRoute(
  step: OnboardingStep,
  investmentOrderId?: string | null,
): Href {
  const route = STEP_ROUTES[step];
  const orderId = investmentOrderId?.trim();
  if (!orderId || !ORDER_SCOPED_STEPS.has(step)) return route;

  // Email carries the order into its own screen *and* into the bank screen it
  // hands off to, so the ID survives the OTP round-trip.
  if (step === 'email') {
    return sipInvestmentOrderRoute(
      String(
        verifyEmailRoute({
          redirect: sipInvestmentOrderRoute(
            String(href(AppRoute.WealthBankAccountAdd)),
            orderId,
          ),
        }),
      ),
      orderId,
    );
  }

  return sipInvestmentOrderRoute(String(route), orderId);
}

/** Convenience: resolve straight to the route the user belongs on. */
export function resolveOnboardingRoute(ctx: OnboardingContext): Href {
  return stepToRoute(resolveOnboardingStep(ctx), ctx.investmentOrderId);
}
