import {
  AppRoute,
  href,
  routeWithSearchParams,
  verifyEmailRoute,
} from '@/lib/routes';
import type { SignupProductInterest } from '@/lib/signup/intent';
import type { OnboardingRoutingProfileFacts } from '@/lib/signup/onboarding-bootstrap';
import { sipInvestmentOrderRoute } from '@/lib/wealth/sip-order-route';
import type { Href } from 'expo-router';

const hasText = (value: string | null | undefined): boolean =>
  Boolean(value?.trim());

export interface OnboardingContext {
  /** Normalized server profile facts. Undefined means the profile is unknown. */
  profile: OnboardingRoutingProfileFacts | undefined;
  /** How many bank accounts the user has on file. Undefined is unknown. */
  bankAccountCount?: number;
  /**
   * The exact order the remaining invest steps belong to, resolved from the
   * server. Null when the user has none.
   */
  investmentOrderId?: string | null;
  /**
   * The investment-order list could not be read at all.
   *
   * Distinct from "no orders": a failed read is not evidence that the amount
   * step is still owed, and treating it as such sent a user who was mid-setup
   * back to create a *second* order. When this is true the amount question is
   * skipped rather than answered from a blank.
   */
  investmentOrdersUnknown?: boolean;
  /**
   * Whether this user still owes us the intent → amount portion of onboarding.
   *
   * Undefined means "not known", which counts as **needed**: the lead is not
   * bound at the moment the name step finishes, and reading undefined as
   * answered is what skipped intent and amount entirely. Only a user whose PAN
   * and email are already verified is exempt, and that is enforced by
   * {@link resolveOnboardingStep}, not by this flag.
   */
  productInterestNeeded?: boolean;
  /** The interest the user has picked, from the lead or the local store. */
  productInterest?: SignupProductInterest | null;
}

export type OnboardingStep =
  'mobile' | 'name' | 'intent' | 'amount' | 'pan' | 'email' | 'bank' | 'done';

/** Which step the user still owes us, by the rule above. */
export function resolveOnboardingStep(
  ctx: OnboardingContext,
): OnboardingStep | null {
  const {
    profile,
    bankAccountCount,
    productInterestNeeded,
    productInterest,
    investmentOrderId,
    investmentOrdersUnknown,
  } = ctx;

  if (!profile) return null;
  if (!profile.mobileVerified) return 'mobile';
  if (!profile.hasFirstName) return 'name';
  if (
    typeof profile.panVerified !== 'boolean' ||
    typeof profile.emailVerified !== 'boolean'
  ) {
    return null;
  }

  /**
   * Onboarding, once finished, stays finished.
   *
   * Everything below this line is a step the user owes us; this is the check
   * that they owe us nothing. It sits above the intent/amount block on purpose,
   * because that block is the only part of onboarding derived from investment
   * orders — and orders move on their own. Cancelling a SIP removes it from the
   * list entirely (core-server filters `order_cancelled`), so a user who had
   * completed every step could come back the next morning to a list of zero
   * orders and be sent to the amount screen on every single app open. Order
   * state must never be able to reopen an onboarding a user has already closed.
   */
  const identityVerified = profile.panVerified && profile.emailVerified;
  if (identityVerified) {
    // Bank existence is the authoritative completion fact. Until it is known,
    // neither a missing lead answer nor missing order may reopen earlier steps.
    if (bankAccountCount === undefined) return null;
    if (bankAccountCount > 0) return 'done';
  } else if (productInterestNeeded ?? true) {
    /**
     * Intent and amount are mandatory, and they come before PAN.
     *
     * Two rules make that hold, and both exist because of the same bug. The
     * requirement is only asked here, of a user whose identity is *not* yet
     * verified — so a user who already has PAN and email can never be sent back
     * to intent, whatever the lead says or fails to say. And an unknown
     * requirement counts as needed rather than as answered.
     *
     * Defaulting unknown to "not needed" is what sent a brand-new user from the
     * name screen straight to PAN: the lead is not bound at that moment, so the
     * requirement reads undefined. The lead then loaded a few screens later,
     * reported no product interest, flipped the requirement to true, and the
     * gate asked for intent *after* PAN and email were already done — then
     * walked the user back through both. Unknown now means the step is still
     * owed, which is the safe direction: the completion check above is what
     * stops an onboarded user ever seeing it again.
     */
    if (!productInterest) return 'intent';
    // The order's own id is the evidence the amount step is behind them: it is
    // the thing that step produces, the thing every step after it is scoped to,
    // and the thing a caller can hand back the moment the server returns it.
    // An unreadable list is not that evidence *and not its absence* — it says
    // nothing, so the question goes unanswered rather than answered wrongly.
    //
    // Borrow users skip this screen: their flow goes intent → PAN.
    if (
      productInterest === 'invest' &&
      !hasText(investmentOrderId) &&
      !investmentOrdersUnknown
    ) {
      return 'amount';
    }
  }
  // PAN verification always precedes email verification for both onboarding
  // branches. The verified PAN screen then resolves the next missing step and
  // hands off to the email OTP without losing the investment-order identity.
  if (!profile.panVerified) return 'pan';
  if (!profile.emailVerified) return 'email';
  if (bankAccountCount === undefined) return null;
  if (bankAccountCount <= 0) return 'bank';
  return 'done';
}

const STEP_ROUTES: Record<OnboardingStep, Href> = {
  mobile: href(AppRoute.SignupVerifyMobile),
  name: href(AppRoute.SignupName),
  intent: href(AppRoute.SignupIntent),
  amount: href(AppRoute.SipCreate),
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
 * The amount screen is not one of them: it is the step that *creates* the
 * order, and handing it an existing ID is what turned a new SIP into an edit of
 * the previous one. It resumes an order only when the route says so explicitly.
 */
const ORDER_SCOPED_STEPS = new Set<OnboardingStep>(['pan', 'email', 'bank']);

/** The query parameter that carries the intent/amount requirement. */
export const PRODUCT_INTEREST_NEEDED_PARAM = 'productInterestNeeded';

/**
 * Steps before PAN, where the requirement is still live and therefore has to
 * travel in the route. Past PAN it decides nothing, so it is left off rather
 * than threaded through the order-scoped routes below.
 */
const PRODUCT_INTEREST_SCOPED_STEPS = new Set<OnboardingStep>([
  'name',
  'intent',
  'amount',
]);

/** Read the requirement back off a route. Undefined when the route omits it. */
export function parseProductInterestNeededParam(
  value: string | string[] | undefined,
): boolean | undefined {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim().toLowerCase();
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return undefined;
}

/**
 * Which screen a step was entered from.
 *
 * Onboarding steps `replace` into each other, so there is no stack to pop and a
 * screen cannot tell how it was reached. The amount screen is entered both from
 * the dashboard and from intent, and Back has to land in a different place for
 * each — so the step that navigates says where it came from, and Back reads it.
 */
export const SIGNUP_ENTRY_PARAM = 'from';

export type SignupEntry = 'intent' | 'amount';

export function parseSignupEntryParam(
  value: string | string[] | undefined,
): SignupEntry | undefined {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim().toLowerCase();
  if (raw === 'intent' || raw === 'amount') return raw;
  return undefined;
}

/** Intent → amount. The requirement rides along as it already did. */
export function amountRouteFromIntent(productInterestNeeded = true): Href {
  return routeWithSearchParams(href(AppRoute.SipCreate), {
    [SIGNUP_ENTRY_PARAM]: 'intent' satisfies SignupEntry,
    [PRODUCT_INTEREST_NEEDED_PARAM]: String(productInterestNeeded),
  });
}

/**
 * Amount → intent, for Back only.
 *
 * The `from` marker is what stops the intent screen bouncing the user straight
 * back here: by then the interest is answered, so the gate resolves to `amount`
 * and would otherwise redirect on mount.
 */
export function intentRouteFromAmount(productInterestNeeded?: boolean): Href {
  return routeWithSearchParams(href(AppRoute.SignupIntent), {
    [SIGNUP_ENTRY_PARAM]: 'amount' satisfies SignupEntry,
    [PRODUCT_INTEREST_NEEDED_PARAM]:
      productInterestNeeded === undefined
        ? undefined
        : String(productInterestNeeded),
  });
}

export interface StepRouteOptions {
  investmentOrderId?: string | null;
  productInterestNeeded?: boolean;
}

export function stepToRoute(
  step: OnboardingStep | null,
  options?: StepRouteOptions,
): Href | null {
  if (!step) return null;
  const { investmentOrderId, productInterestNeeded } = options ?? {};
  const base = STEP_ROUTES[step];
  const route =
    productInterestNeeded !== undefined &&
    PRODUCT_INTEREST_SCOPED_STEPS.has(step)
      ? (`${String(base)}${String(base).includes('?') ? '&' : '?'}${PRODUCT_INTEREST_NEEDED_PARAM}=${productInterestNeeded}` as Href)
      : base;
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
export function resolveOnboardingRoute(ctx: OnboardingContext): Href | null {
  return stepToRoute(resolveOnboardingStep(ctx), {
    investmentOrderId: ctx.investmentOrderId,
    productInterestNeeded: ctx.productInterestNeeded,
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
