import type { User } from '@/api/types/user.types';
import { AppRoute, href, verifyEmailRoute } from '@/lib/routes';
import type { SignupProductInterest } from '@/lib/signup/intent';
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

export function stepToRoute(step: OnboardingStep): Href {
  return STEP_ROUTES[step];
}

/** Convenience: resolve straight to the route the user belongs on. */
export function resolveOnboardingRoute(ctx: OnboardingContext): Href {
  return stepToRoute(resolveOnboardingStep(ctx));
}
