/**
 * The progress-bar ladders, as a pure function of a screen group and a journey.
 *
 * Dependency-free for the same reason as `onboarding-step-policy.ts`: it is the
 * rule, not the wiring. `flow-steps.ts` owns the route table that maps an
 * `AppRoute` to one of the groups below, and this file owns what each group is
 * *worth* in each journey.
 */

/**
 * Which run of the setup flow a screen belongs to.
 *
 * A user signing up walks identity work (PAN, email) and their first SIP as one
 * journey — seven steps. Everyone setting up their second SIP and beyond walks
 * five, because the identity rungs are behind them for good. Flattened into one
 * ladder, every standalone SIP would report a step number from a journey that
 * user finished months ago; split by journey, both read correctly.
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
 * One rung per *logical* step, not per screen.
 *
 * `details` is four screens and a gate — compliance answers, personal details,
 * DigiLocker and the signature capture are one question ("tell us about
 * yourself") and the readiness call between them has no content of its own.
 * `consent` covers the final OTP and the payment that follows it: a monthly SIP
 * never sees the payment screen, so a rung of its own would leave every SIP
 * ending at 6 of 7.
 */
export type SipSetupStepGroup =
  | 'amount'
  | 'pan'
  | 'email'
  | 'bank'
  | 'mandate'
  | 'details'
  | 'consent'
  | 'done';

/**
 * PAN and email exist only inside a first investment.
 *
 * The onboarding gate is the only thing that routes to them, and it only does
 * so for an account that is not yet complete. Forcing the journey here rather
 * than trusting the marker means those two screens keep the seven-step bar even
 * when the parameter is lost — the one place where falling back to five would
 * shorten the bar *mid-journey* rather than for a whole run.
 */
const FIRST_INVESTMENT_ONLY_GROUPS: readonly SipSetupStepGroup[] = [
  'pan',
  'email',
];

function isFirstInvestmentOnlyGroup(group: SipSetupStepGroup): boolean {
  return FIRST_INVESTMENT_ONLY_GROUPS.includes(group);
}

const FIRST_INVESTMENT_LADDER: Record<SipSetupStepGroup, number> = {
  amount: 1,
  pan: 2,
  email: 3,
  bank: 4,
  mandate: 5,
  details: 6,
  consent: 7,
  done: 8,
};

const REPEAT_INVESTMENT_LADDER: Record<SipSetupStepGroup, number | null> = {
  amount: 1,
  // Never entered on a repeat run; see `isFirstInvestmentOnlyGroup`.
  pan: null,
  email: null,
  bank: 2,
  mandate: 3,
  details: 4,
  consent: 5,
  done: 6,
};

/**
 * Seven and five, and the totals never change inside a run.
 *
 * `done` is `total + 1` in each ladder: one past the last rung, so every segment
 * reads as completed and none is current.
 */
export const SIP_SETUP_TOTAL_STEPS: Record<SipSetupJourney, number> = {
  'first-investment': 7,
  'repeat-investment': 5,
};

export interface SipSetupStepPosition {
  journey: SipSetupJourney;
  /** 1-indexed. `totalSteps + 1` is the finished state. */
  currentStep: number;
  totalSteps: number;
}

/**
 * Where a group sits in the ladder for the given journey, or null for a screen
 * that shows no bar in that journey.
 */
export function resolveSipSetupStepPosition(
  group: SipSetupStepGroup,
  journey: SipSetupJourney = DEFAULT_SIP_SETUP_JOURNEY,
): SipSetupStepPosition | null {
  const resolved: SipSetupJourney = isFirstInvestmentOnlyGroup(group)
    ? 'first-investment'
    : journey;
  const step =
    resolved === 'first-investment'
      ? FIRST_INVESTMENT_LADDER[group]
      : REPEAT_INVESTMENT_LADDER[group];
  if (step == null) return null;
  return {
    journey: resolved,
    currentStep: step,
    totalSteps: SIP_SETUP_TOTAL_STEPS[resolved],
  };
}
