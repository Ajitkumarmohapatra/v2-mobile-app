import type { IntentFlow } from '@/components/app/signup/intent/intent-card';
import { AppRoute, href } from '@/lib/routes';
import type { Href } from 'expo-router';

export type SignupProductInterest = 'invest' | 'lamf';
export type PostBankAction = 'mandate' | 'unlock-credit';

export function isSignupProductInterest(
  value: unknown,
): value is SignupProductInterest {
  return value === 'invest' || value === 'lamf';
}

/**
 * Intent → domain mappings for the signup intent step.
 *
 * Invest starts with amount/fund selection. LAMF starts with PAN and diverges
 * to the unlock-credit screen after bank verification.
 */

const INTENT_PRODUCT_INTEREST: Record<IntentFlow, SignupProductInterest> = {
  save: 'invest',
  borrow: 'lamf',
};

const PRODUCT_INTEREST_INTENT: Record<SignupProductInterest, IntentFlow> = {
  invest: 'save',
  lamf: 'borrow',
};

export const INTENT_CTA_LABEL: Record<IntentFlow, string> = {
  save: 'Start Building Wealth',
  borrow: 'Loan Against Mutual Funds',
};

export function intentToProductInterest(
  intent: IntentFlow,
): SignupProductInterest {
  return INTENT_PRODUCT_INTEREST[intent];
}

export function productInterestToIntent(
  productInterest: SignupProductInterest,
): IntentFlow {
  return PRODUCT_INTEREST_INTENT[productInterest];
}

export function getIntentNextRoute(
  productInterest: SignupProductInterest,
): Href {
  return productInterest === 'lamf'
    ? href(AppRoute.SignupPanDetails)
    : href(AppRoute.SipCreate);
}

export function getPostBankAction(
  productInterest: SignupProductInterest,
): PostBankAction {
  return productInterest === 'lamf' ? 'unlock-credit' : 'mandate';
}

/**
 * Whether the screen after bank selection can be decided at all.
 *
 * An investment order names the destination on its own. Without one, the
 * product interest is the only thing that separates the mandate from the borrow
 * hand-off, so an unknown interest leaves nowhere truthful to send the user —
 * which the CTA must say, rather than accepting a tap and doing nothing.
 */
export function canResolvePostBankAction(
  productInterest: SignupProductInterest | undefined,
  investmentOrderId: string,
): boolean {
  return Boolean(investmentOrderId.trim()) || productInterest !== undefined;
}
