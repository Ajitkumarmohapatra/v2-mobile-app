import type { User } from '@/api/types/user.types';
import {
  AppRoute,
  href,
  routeWithSearchParams,
  verifyEmailRoute,
} from '@/lib/routes';
import type { SignupProductInterest } from '@/lib/signup/intent';
import { sipInvestmentOrderRoute } from '@/lib/wealth/sip-order-route';
import type { Href } from 'expo-router';

/**
 * The post-login / onboarding gate.
 *
 * One rule, evaluated in order, for every screen after mobile OTP:
 *
 *   no first name                      → name
 *   product interest needed, unset     → intent
 *   product interest needed, invest,
 *     no investment order yet          → amount
 *   no verified PAN                    → PAN
 *   no verified email                  → email
 *   no bank account                    → bank
 *   otherwise                          → home
 *
 * Intent and amount are required only when `productInterestNeeded` says so —
 * that flag is decided from the lead (`productInterest === null` means the user
 * has never answered) and then travels with the flow, so it survives a refetch
 * that cannot read the lead back. A user whose lead already carries an interest
 * never sees either screen again; both still exist and are entered on demand.
 * When the amount screen has created an investment order, that order's ID rides
 * along through the steps below (see `ORDER_SCOPED_STEPS`) so one continuous run
 * ends at bank selection rather than the dashboard.
 *
 * Everything it reads is server truth (the user, the user's bank accounts),
 * because local stores go stale the moment a user switches device or
 * reinstalls — and a stale answer here sends someone back through steps they
 * have already finished.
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
  /** How many bank accounts the user has on file. */
  bankAccountCount: number;
  /**
   * The exact order the remaining invest steps belong to, resolved from the
   * server. Null when there is none, or when more than one is in setup and the
   * gate therefore cannot say which one this user is mid-way through.
   */
  investmentOrderId?: string | null;
  /**
   * Whether this user still owes us the intent → amount portion of onboarding.
   * True for a lead whose `productInterest` is null; false once the lead has
   * one. Undefined means "not known", which is treated as not needed so an
   * unreadable lead can never re-ask a user who has already answered.
   */
  productInterestNeeded?: boolean;
  /** The interest the user has picked, from the lead or the local store. */
  productInterest?: SignupProductInterest | null;
  /** True once the amount screen has created an investment order. */
  hasInvestmentOrder?: boolean;
}

export type OnboardingStep =
  'name' | 'intent' | 'amount' | 'pan' | 'email' | 'bank' | 'done';

/** Which step the user still owes us, by the rule above. */
export function resolveOnboardingStep(ctx: OnboardingContext): OnboardingStep {
  const {
    user,
    bankAccountCount,
    productInterestNeeded,
    productInterest,
    hasInvestmentOrder,
  } = ctx;
  const panVerified = hasText(user?.panNumber) && Boolean(user?.isPanVerified);

  if (!hasText(user?.firstName)) return 'name';
  // Both screens are mandatory for a user who has never declared an interest,
  // and only for them. Borrow users skip the amount screen: their flow goes
  // straight from intent to PAN.
  if (productInterestNeeded) {
    if (!productInterest) return 'intent';
    if (productInterest === 'invest' && !hasInvestmentOrder) return 'amount';
  }
  if (!panVerified) return 'pan';
  if (!hasText(user?.email) || !user?.isEmailVerified) return 'email';
  if (bankAccountCount <= 0) return 'bank';
  return 'done';
}

const STEP_ROUTES: Record<OnboardingStep, Href> = {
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
  step: OnboardingStep,
  options?: StepRouteOptions,
): Href {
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
export function resolveOnboardingRoute(ctx: OnboardingContext): Href {
  return stepToRoute(resolveOnboardingStep(ctx), {
    investmentOrderId: ctx.investmentOrderId,
    productInterestNeeded: ctx.productInterestNeeded,
  });
}
