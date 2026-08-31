import { AppRoute } from '@/lib/routes';
import {
  BANK_ADD_ENTRY_PARAM,
  parseBankAddEntryParam,
} from '@/lib/wealth/sip-setup-back';

/**
 * The two progress contexts a screen can belong to.
 *
 * Deliberately separate ladders rather than one linear count. A user signing up
 * runs both: onboarding identity work, with the SIP they are setting up threaded
 * through it. Flattened into a single bar, every standalone SIP — the second
 * one, and every one after — would report a step number from a journey that user
 * finished months ago.
 */
export enum StepperFlow {
  Onboarding = 'ONBOARDING',
  SipCreate = 'SIP_CREATE',
}

/**
 * Onboarding's ladder.
 *
 * Positions 2 and 3 are absent on purpose. Step 3 is the amount screen, which
 * sits inside onboarding but reports against {@link SIP_CREATE_STEP} — the SIP
 * it creates is its own journey and carries its own bar. Step 2 is the intent
 * screen, which deliberately shows no bar at all (see
 * {@link NO_STEPPER_ROUTES}). Renumbering around the gaps would make the
 * onboarding bar jump backwards the moment a screen handed over, so the gaps
 * stay and steps 2 and 3 simply read as completed from PAN onwards.
 *
 * Mobile verification sits before all of this and shows no bar at all. The
 * resolver still names it as an authenticated safety step when a profile says
 * the mobile is unverified; it simply has no progress-bar rung.
 */
export const ONBOARDING_STEP = {
  /** First-name capture. */
  name: 1,
  /** PAN entry and its verification states. */
  pan: 4,
  /** Email entry and its OTP. */
  email: 5,
  /** First bank account, added because the user has none. */
  bank: 6,
} as const;

/**
 * Six, because `bank` is both the highest rung and the last one.
 *
 * The instant an account saves, `resolveOnboardingStep` flips to `'done'`
 * (`lib/signup/onboarding-flow.ts`) and every screen after it is SIP context. A
 * larger total would leave trailing segments that can never fill, which reads as
 * "not finished" to a user who is.
 */
export const ONBOARDING_TOTAL_STEPS = 6;

/**
 * SIP creation's ladder — the same five steps whether the user is onboarding or
 * setting up their tenth SIP.
 *
 * One rung per *logical* step, not per screen: compliance answers, personal
 * details, DigiLocker and the signature capture are four screens of one question
 * — "tell us about yourself" — and the readiness gate between them is an API
 * call with no content of its own. They share step 4 so the bar reflects what
 * the user is doing rather than which endpoint is in flight.
 */
export const SIP_CREATE_STEP = {
  /** Fund and instalment amount. */
  amount: 1,
  /** Pick the debit account, or add one when there is nothing to pick. */
  bankAccount: 2,
  /** AutoPay mandate with that bank, including its return states. */
  mandate: 3,
  /** Compliance, personal details and identity KYC. */
  additionalDetails: 4,
  /** Final consent and its OTP. */
  consent: 5,
} as const;

export const SIP_CREATE_TOTAL_STEPS = 5;

export const STEPPER_TOTAL_STEPS: Record<StepperFlow, number> = {
  [StepperFlow.Onboarding]: ONBOARDING_TOTAL_STEPS,
  [StepperFlow.SipCreate]: SIP_CREATE_TOTAL_STEPS,
};

export interface StepperPosition {
  flow: StepperFlow;
  /**
   * 1-indexed. `totalSteps + 1` is the finished state — every segment reads as
   * completed and none is current.
   */
  currentStep: number;
  totalSteps: number;
}

/** Search parameters as expo-router hands them over. */
export type StepperRouteParams = Record<string, string | string[] | undefined>;

interface FlowStep {
  flow: StepperFlow;
  step: number;
}

/**
 * A route's position, or the rule for reading it off the route's parameters when
 * the path alone cannot say.
 */
type StepEntry = FlowStep | ((params: StepperRouteParams) => FlowStep);

const onboarding = (step: number): FlowStep => ({
  flow: StepperFlow.Onboarding,
  step,
});
const sipCreate = (step: number): FlowStep => ({
  flow: StepperFlow.SipCreate,
  step,
});

/**
 * Every screen that shows a progress bar, and where it sits.
 *
 * This map is the only place a step number exists. A screen never says which
 * step it is — it renders a `PageHeader` and the header reads the route — so
 * inserting a screen into a flow is one line here rather than an edit to the
 * screens around it, and a screen with several internal states (input → OTP,
 * loading, error, retry) cannot drift between them.
 *
 * Dynamic routes are absent by construction: a concrete pathname never equals a
 * pattern like `/wealth/sip/details/[sipId]`, and none of them is a setup step.
 */
const ROUTE_STEPS: Partial<Record<AppRoute, StepEntry>> = {
  // ── Onboarding ────────────────────────────────────────────────────────────
  [AppRoute.SignupName]: onboarding(ONBOARDING_STEP.name),
  [AppRoute.SignupPanDetails]: onboarding(ONBOARDING_STEP.pan),
  [AppRoute.SignupVerifyEmail]: onboarding(ONBOARDING_STEP.email),

  /*
    The one route both flows own, told apart by a marker that already exists.

    Onboarding `replace`s into add-bank with no marker, because the user has no
    accounts and there is no list to have come from. The account list `push`es
    into it carrying `from=select` — a contract `resolveAddBankBackHref` already
    depends on for Back. Reading the same marker here keeps the two answers in
    agreement and adds nothing to the navigation for the bar's sake.

    Reading the marker rather than the onboarding gate also keeps the answer
    stable while the user is standing on the screen: saving the account takes
    `bankAccountCount` from 0 to 1 and flips the gate to `'done'`, which would
    swing the bar from 6/6 onboarding to 2/5 SIP before the screen navigated.
  */
  [AppRoute.WealthBankAccountAdd]: (params) =>
    parseBankAddEntryParam(params[BANK_ADD_ENTRY_PARAM]) === 'select'
      ? sipCreate(SIP_CREATE_STEP.bankAccount)
      : onboarding(ONBOARDING_STEP.bank),

  // ── SIP creation ──────────────────────────────────────────────────────────
  [AppRoute.SipCreate]: sipCreate(SIP_CREATE_STEP.amount),
  [AppRoute.SipBankAccountSelect]: sipCreate(SIP_CREATE_STEP.bankAccount),

  [AppRoute.SipBankAccountMandate]: sipCreate(SIP_CREATE_STEP.mandate),
  [AppRoute.SipBankAccountMandateAuthorize]: sipCreate(SIP_CREATE_STEP.mandate),
  [AppRoute.SipBankAccountMandateSuccess]: sipCreate(SIP_CREATE_STEP.mandate),
  [AppRoute.SipBankAccountMandateFailed]: sipCreate(SIP_CREATE_STEP.mandate),

  [AppRoute.WealthAdditionalDetailsAddress]: sipCreate(
    SIP_CREATE_STEP.additionalDetails,
  ),
  [AppRoute.WealthAdditionalDetailsCompliance]: sipCreate(
    SIP_CREATE_STEP.additionalDetails,
  ),
  [AppRoute.WealthAdditionalDetails]: sipCreate(
    SIP_CREATE_STEP.additionalDetails,
  ),
  [AppRoute.SipReadiness]: sipCreate(SIP_CREATE_STEP.additionalDetails),
  [AppRoute.WealthKycDigilocker]: sipCreate(SIP_CREATE_STEP.additionalDetails),
  /*
    The DigiLocker hand-off itself. A verification surface rather than a step,
    but still inside the details question — and dropping the bar for the
    round-trip, then bringing it back on return, reads as progress lost.
  */
  [AppRoute.WealthKycDigilockerRedirect]: sipCreate(
    SIP_CREATE_STEP.additionalDetails,
  ),
  [AppRoute.WealthKycSignature]: sipCreate(SIP_CREATE_STEP.additionalDetails),

  /*
    Consent and its OTP, and the success screen that follows on the same route.
    At 5 of 5 there is no remaining segment left to grey out, so the finished
    state the flow ends on needs no separate entry.
  */
  [AppRoute.SipConsent]: sipCreate(SIP_CREATE_STEP.consent),

  /*
    Payment shares the consent rung rather than adding a sixth. One rung per
    *logical* step, and "pay for and confirm this order" is one step from the
    user's side — consent and the charge that places the order are the same
    question asked twice, in the same sitting. It is also the only reading that
    works for both order kinds: a monthly SIP never sees this screen, so a rung
    of its own would leave every SIP reporting 5 of 6 at the end of a finished
    journey.
  */
  [AppRoute.SipPayment]: sipCreate(SIP_CREATE_STEP.consent),

  /*
    Setup is over: one past the last rung, so every segment reads as completed.
    The celebration screen currently renders `StoryVideo`, which owns its own
    chrome and no `PageHeader`, so nothing draws this today — it is here so the
    finished state is defined rather than accidental.
  */
  [AppRoute.SipFirstSipCongrats]: sipCreate(SIP_CREATE_TOTAL_STEPS + 1),
};

/**
 * Flow-adjacent routes that deliberately show no bar.
 *
 * Kept apart from "not in the map at all" so {@link warnUnmappedFlowRoute} can
 * tell a decision from an omission — the drift `lib/wealth/sip-setup-steps.ts`
 * documented before it was deleted started as exactly that ambiguity.
 */
const NO_STEPPER_ROUTES: ReadonlySet<string> = new Set<AppRoute>([
  /* Pre-account: there is no journey to report progress against yet. */
  AppRoute.SignupVerifyMobile,
  /*
    Intent is a choice about which product to start with, not a form to fill in.
    A bar here framed the choice as an obstacle between the user and the app, so
    it is deliberately bare. It keeps its rung number in ONBOARDING_STEP's gap
    rather than being renumbered away, so the bar never moves backwards.
  */
  AppRoute.SignupIntent,
  /* Redirect endpoints and chrome-free takeovers, not screens. */
  AppRoute.SipBankAccountMandateVerify,
  AppRoute.SipBankAccountMandateCallback,
  AppRoute.SipPaymentStatus,
  AppRoute.WealthKycVerifyWebView,
  /* The flow ended rather than completed; a full bar would misreport it. */
  AppRoute.SipOrderFailed,
  /* Portfolio screens that live under the same path prefixes as setup. */
  AppRoute.WealthSipList,
  AppRoute.WealthTransactions,
]);

/** Path prefixes the two flows live under, for the development-only check. */
const FLOW_PATH_PREFIXES = [
  '/signup',
  '/wealth/sip',
  '/wealth/bank-account',
  '/wealth/additional-details',
  '/wealth/kyc',
] as const;

/**
 * Trim a pathname to the form {@link AppRoute} stores it in.
 *
 * `usePathname` already drops the query string, but a trailing slash survives a
 * deep link and would miss the lookup by one character.
 */
function normalizePathname(pathname: string): string {
  const trimmed = pathname.trim();
  if (trimmed.length > 1 && trimmed.endsWith('/')) return trimmed.slice(0, -1);
  return trimmed;
}

/**
 * Say so, in development, when a route inside a flow has no answer here.
 *
 * A screen added to onboarding or SIP setup and forgotten here shows no bar and
 * raises nothing — the silent failure this whole map exists to prevent. Only
 * routes declared in {@link AppRoute} are checked, so a concrete path filled in
 * from a dynamic pattern never trips it.
 */
function warnUnmappedFlowRoute(path: string): void {
  if (!__DEV__) return;
  if (!FLOW_PATH_PREFIXES.some((prefix) => path.startsWith(prefix))) return;
  if (!Object.values(AppRoute).includes(path as AppRoute)) return;
  if (NO_STEPPER_ROUTES.has(path)) return;
  console.warn(
    `[flow-steps] ${path} is inside a stepper flow but has no entry. Add it to ROUTE_STEPS, or to NO_STEPPER_ROUTES if it should show no bar.`,
  );
}

/**
 * Where the given route sits, or null when it shows no progress bar.
 *
 * Pure and synchronous: the answer is the route plus what the route carries,
 * never anything fetched or remembered. That is what makes the bar correct on a
 * back navigation, a retried step, a resumed journey and a cold start alike —
 * there is no progress state that could have gone stale, and nothing to wait on
 * before the first paint.
 */
export function resolveStepperPosition(
  pathname: string | null | undefined,
  params: StepperRouteParams = {},
): StepperPosition | null {
  if (!pathname) return null;
  const path = normalizePathname(pathname);
  const entry = ROUTE_STEPS[path as AppRoute];
  if (!entry) {
    warnUnmappedFlowRoute(path);
    return null;
  }

  const { flow, step } = typeof entry === 'function' ? entry(params) : entry;
  return { flow, currentStep: step, totalSteps: STEPPER_TOTAL_STEPS[flow] };
}
