import type { User } from '@/api/types/user.types';
import { ROUTES, verifyEmailRoute } from '@/lib/routes';
import {
  getIntentNextRoute,
  type SignupProductInterest,
} from '@/lib/signup/intent';
import type { Href } from 'expo-router';

/**
 * The onboarding chain, in order:
 *
 *   mobile-otp → name → intent → invest-amount (invest only) → pan → email
 *   → fetch-bank → bank-select → mandate → kyc-gate
 *   → additional-details / kyc / invest-confirmation → dashboard
 *
 * This module owns the **exit** decision for every step up to fetch-bank —
 * the part that can be answered from locally-known state (the user profile and
 * the onboarding stores) with no network call.
 *
 * From fetch-bank onward, completion depends on server state (bank accounts,
 * mandate status, KYC), so those steps keep resolving their own next route
 * from the queries they already run. `useMandateFlow` in particular owns the
 * kyc-gate branch: incomplete details → additional-details, KYC needed →
 * digilocker, otherwise → invest confirmation.
 */

/** Everything the resolver needs, all of it available without a request. */
export interface OnboardingContext {
  user: Pick<
    User,
    | 'firstName'
    | 'middleName'
    | 'lastName'
    | 'panNumber'
    | 'isPanVerified'
    | 'isEmailVerified'
  > | null;
  productInterest: SignupProductInterest | null;
  /** True once the user has chosen an amount / fund to invest in. */
  hasInvestmentDraft: boolean;
}

const hasText = (value: string | null | undefined): boolean =>
  Boolean(value?.trim());

export function hasName(
  user: Pick<User, 'firstName' | 'middleName' | 'lastName'> | null | undefined,
): boolean {
  return Boolean(
    user &&
    [user.firstName, user.middleName, user.lastName].some((part) =>
      hasText(part),
    ),
  );
}

export function hasVerifiedPan(
  user: Pick<User, 'panNumber' | 'isPanVerified'> | null | undefined,
): boolean {
  return Boolean(user?.isPanVerified && hasText(user.panNumber));
}

/**
 * First step the user has not finished yet.
 *
 * Resolution stops at fetch-bank: whether a bank, mandate or KYC is done is
 * server state, and guessing at it from a stale profile would bounce the user
 * backwards through steps they have already completed.
 */
export function resolveOnboardingRoute(ctx: OnboardingContext): Href {
  const { user, productInterest, hasInvestmentDraft } = ctx;

  if (!hasName(user)) return ROUTES.signupName;
  if (!productInterest) return ROUTES.signupIntent;

  // Invest picks an amount and a fund before identity; LAMF goes straight to
  // PAN. `getIntentNextRoute` already encodes that split — reuse it.
  if (productInterest === 'invest' && !hasInvestmentDraft) {
    return getIntentNextRoute(productInterest);
  }

  if (!hasVerifiedPan(user)) return ROUTES.panDetails;

  // Email verify hands off to fetch-bank, the next step for both product
  // interests — the invest/LAMF split happens later, after bank select.
  if (!user?.isEmailVerified) {
    return verifyEmailRoute({ redirect: ROUTES.bankAccountAdd });
  }

  return ROUTES.bankAccountAdd;
}
