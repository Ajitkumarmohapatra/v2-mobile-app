/**
 * The progress-bar ladders, as a pure function of a screen group, a journey and
 * the kind of order being set up.
 *
 * Dependency-free for the same reason as `onboarding-step-policy.ts`: it is the
 * rule, not the wiring. `flow-steps.ts` owns the route table that maps an
 * `AppRoute` to one of the groups below, and this file owns what each group is
 * *worth*.
 */

/**
 * Which run of the setup flow a screen belongs to.
 *
 * A user signing up walks identity work (PAN, email) and their first investment
 * as one journey. Everyone setting up their second investment and beyond skips
 * the identity rungs for good. Flattened into one ladder, every standalone SIP
 * would report a step number from a journey that user finished months ago;
 * split by journey, both read correctly.
 */
export type SipSetupJourney = 'first-investment' | 'repeat-investment';

/** The query parameter carrying the journey between screens. */
export const SIP_SETUP_JOURNEY_PARAM = 'setupJourney';

/**
 * What an absent marker means.
 *
 * Repeat, deliberately. The marker is client-side and order-bound, so a
 * reinstall, a second device or an external return that drops the query string
 * can lose it — and under-reporting the total is the harmless direction: the
 * bar is shorter than the truth, but it never grows mid-flow and it never
 * changes where the user is sent.
 */
export const DEFAULT_SIP_SETUP_JOURNEY: SipSetupJourney = 'repeat-investment';

export function isSipSetupJourney(value: unknown): value is SipSetupJourney {
  return value === 'first-investment' || value === 'repeat-investment';
}

/** Read a journey back off a route. Undefined when the route omits it. */
export function parseSipSetupJourneyParam(
  value: string | string[] | undefined,
): SipSetupJourney | undefined {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim().toLowerCase();
  return isSipSetupJourney(raw) ? raw : undefined;
}

/**
 * The two order kinds, which walk different middles.
 *
 * A recurring order authorises AutoPay *before* the consent OTP; a one-time
 * order pays *after* it. Same number of rungs either way — one authorisation
 * step each — but they sit on opposite sides of consent, which is why the
 * consent rung is the only one whose number depends on the kind.
 */
export type SipSetupOrderKind = 'systematic' | 'lumpsum';

/**
 * Assumed when the kind is not known yet.
 *
 * A wrong guess can only mis-state the consent rung by one, and never
 * backwards: guessing recurring shows consent as the last rung, and a one-time
 * order then moves on to payment at that same last rung rather than reversing.
 */
export const DEFAULT_SIP_SETUP_ORDER_KIND: SipSetupOrderKind = 'systematic';

/**
 * One rung per *logical* step, and only for steps every order actually walks.
 *
 * Personal details, compliance answers and identity KYC are deliberately absent:
 * the readiness gate decides screen by screen whether the backend still wants
 * any of them, so for most users they never appear at all. Numbering a step
 * that may not happen makes the bar promise work that is not coming — they are
 * shown without a bar instead.
 *
 * The celebration and failure screens are absent for the opposite reason: setup
 * is over by the time they render, so there is no progress left to report.
 */
export type SipSetupStepGroup =
  'amount' | 'pan' | 'email' | 'bank' | 'mandate' | 'consent' | 'payment';

/**
 * PAN and email exist only inside a first investment.
 *
 * The onboarding gate is the only thing that routes to them, and it only does
 * so for an account that is not yet complete. Forcing the journey here rather
 * than trusting the marker means those two screens keep the longer bar even
 * when the parameter is lost — the one place where falling back would shorten
 * the bar *mid-journey* rather than for a whole run.
 */
const FIRST_INVESTMENT_ONLY_GROUPS: readonly SipSetupStepGroup[] = [
  'pan',
  'email',
];

function isFirstInvestmentOnlyGroup(group: SipSetupStepGroup): boolean {
  return FIRST_INVESTMENT_ONLY_GROUPS.includes(group);
}

/**
 * Two groups name the order kind by existing at all.
 *
 * Only a recurring order raises an AutoPay mandate, and only a one-time order
 * reaches a payment screen — core-server refuses to mint a checkout link for a
 * SIP. So standing on either screen is stronger evidence than anything the
 * caller could pass in, and it is used in preference to it. Without this, a
 * one-time order whose kind had not been read yet would fall back to the
 * recurring ladder and find no rung for payment at all.
 */
const ORDER_KIND_BY_GROUP: Partial<
  Record<SipSetupStepGroup, SipSetupOrderKind>
> = {
  mandate: 'systematic',
  payment: 'lumpsum',
};

/**
 * Four rungs on a repeat run, six on a first one — for both order kinds.
 *
 * Recurring:  amount -> bank -> AutoPay -> confirm
 * One-time:   amount -> bank -> confirm -> pay
 *
 * `null` marks a rung an order kind never walks, which is what keeps the two
 * totals equal: a recurring order has no payment screen and a one-time order
 * has no mandate, so each spends exactly one rung on its own authorisation step.
 */
type Ladder = Record<SipSetupStepGroup, number | null>;

const LADDERS: Record<SipSetupJourney, Record<SipSetupOrderKind, Ladder>> = {
  'first-investment': {
    systematic: {
      amount: 1,
      pan: 2,
      email: 3,
      bank: 4,
      mandate: 5,
      consent: 6,
      payment: null,
    },
    lumpsum: {
      amount: 1,
      pan: 2,
      email: 3,
      bank: 4,
      mandate: null,
      consent: 5,
      payment: 6,
    },
  },
  'repeat-investment': {
    systematic: {
      amount: 1,
      pan: null,
      email: null,
      bank: 2,
      mandate: 3,
      consent: 4,
      payment: null,
    },
    lumpsum: {
      amount: 1,
      pan: null,
      email: null,
      bank: 2,
      mandate: null,
      consent: 3,
      payment: 4,
    },
  },
};

/** The totals never change inside a run, whichever order kind it turns out to be. */
export const SIP_SETUP_TOTAL_STEPS: Record<SipSetupJourney, number> = {
  'first-investment': 6,
  'repeat-investment': 4,
};

export interface SipSetupStepPosition {
  journey: SipSetupJourney;
  currentStep: number;
  totalSteps: number;
}

/**
 * Where a group sits, or null for a screen that shows no bar in that context.
 *
 * A group with no rung in the resolved ladder — payment on a recurring order,
 * mandate on a one-time one — returns null rather than a number, because the
 * screen is not part of that order's journey at all.
 */
export function resolveSipSetupStepPosition(
  group: SipSetupStepGroup,
  journey: SipSetupJourney = DEFAULT_SIP_SETUP_JOURNEY,
  orderKind: SipSetupOrderKind = DEFAULT_SIP_SETUP_ORDER_KIND,
): SipSetupStepPosition | null {
  const resolved: SipSetupJourney = isFirstInvestmentOnlyGroup(group)
    ? 'first-investment'
    : journey;
  const kind = ORDER_KIND_BY_GROUP[group] ?? orderKind;
  const step = LADDERS[resolved][kind][group];
  if (step == null) return null;
  return {
    journey: resolved,
    currentStep: step,
    totalSteps: SIP_SETUP_TOTAL_STEPS[resolved],
  };
}
