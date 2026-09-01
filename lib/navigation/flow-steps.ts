import {
  DEFAULT_SIP_SETUP_JOURNEY,
  SIP_SETUP_JOURNEY_PARAM,
  SIP_SETUP_TOTAL_STEPS,
  parseSipSetupJourneyParam,
  resolveSipSetupStepPosition,
  type SipSetupJourney,
  type SipSetupStepGroup,
  type SipSetupStepPosition,
} from '@/lib/navigation/flow-step-policy';
import { AppRoute } from '@/lib/routes';

export {
  DEFAULT_SIP_SETUP_JOURNEY,
  SIP_SETUP_JOURNEY_PARAM,
  SIP_SETUP_TOTAL_STEPS,
  parseSipSetupJourneyParam,
  type SipSetupJourney,
  type SipSetupStepGroup,
};

export type StepperPosition = SipSetupStepPosition;

/** Search parameters as expo-router hands them over. */
export type StepperRouteParams = Record<string, string | string[] | undefined>;

/**
 * A route's group, or the rule for reading it off the route's parameters when
 * the path alone cannot say.
 */
type StepEntry =
  SipSetupStepGroup | ((params: StepperRouteParams) => SipSetupStepGroup);

/**
 * Every screen that shows a progress bar, and which logical step it is.
 *
 * This map is the only place a screen's position exists. A screen never says
 * which step it is — it renders a `PageHeader` and the header reads the route —
 * so inserting a screen into the flow is one line here rather than an edit to
 * the screens around it, and a screen with several internal states (input →
 * OTP, loading, error, retry) cannot drift between them.
 *
 * The *number* the group is worth belongs to `flow-step-policy.ts`, because it
 * depends on which journey the user is on and this map cannot know that.
 *
 * Dynamic routes are absent by construction: a concrete pathname never equals a
 * pattern like `/wealth/sip/details/[sipId]`, and none of them is a setup step.
 */
const ROUTE_STEPS: Partial<Record<AppRoute, StepEntry>> = {
  // ── Identity, first investment only ───────────────────────────────────────
  /* PAN, the full name it is verified against, and the date of birth. */
  [AppRoute.SignupPanDetails]: 'pan',
  [AppRoute.SignupVerifyEmail]: 'email',

  // ── The investment itself ─────────────────────────────────────────────────
  [AppRoute.SipCreate]: 'amount',
  [AppRoute.SipBankAccountSelect]: 'bank',

  /*
    Adding an account and choosing one are the same rung.

    They used to differ: onboarding's add-bank was the last onboarding step and
    the list was SIP step 2, so the screen had to read `from=select` to tell
    which bar it was on. With one ladder per journey they are both simply "link
    a bank", and the entry marker — which `resolveAddBankBackHref` still needs
    for Back — no longer decides anything here.

    That also removes a wrinkle worth not re-introducing: saving the account
    used to flip the onboarding gate to `done` and swing the bar from 6/6 to
    2/5 while the user was still standing on the screen.
  */
  [AppRoute.WealthBankAccountAdd]: 'bank',

  [AppRoute.SipBankAccountMandate]: 'mandate',
  [AppRoute.SipBankAccountMandateAuthorize]: 'mandate',
  [AppRoute.SipBankAccountMandateSuccess]: 'mandate',
  [AppRoute.SipBankAccountMandateFailed]: 'mandate',

  [AppRoute.WealthAdditionalDetailsAddress]: 'details',
  [AppRoute.WealthAdditionalDetailsCompliance]: 'details',
  [AppRoute.WealthAdditionalDetails]: 'details',
  [AppRoute.SipReadiness]: 'details',
  [AppRoute.WealthKycDigilocker]: 'details',
  /*
    The DigiLocker hand-off itself. A verification surface rather than a step,
    but still inside the details question — and dropping the bar for the
    round-trip, then bringing it back on return, reads as progress lost.
  */
  [AppRoute.WealthKycDigilockerRedirect]: 'details',
  [AppRoute.WealthKycSignature]: 'details',

  /*
    Consent and its OTP, and the success screen that follows on the same route.
    At the last rung there is no remaining segment left to grey out, so the
    finished state the flow ends on needs no separate entry.
  */
  [AppRoute.SipConsent]: 'consent',

  /*
    Payment shares the consent rung rather than adding another. One rung per
    *logical* step, and "pay for and confirm this order" is one step from the
    user's side — consent and the charge that places the order are the same
    question asked twice, in the same sitting. It is also the only reading that
    works for both order kinds: a monthly SIP never sees this screen, so a rung
    of its own would leave every SIP reporting one short of a finished journey.
  */
  [AppRoute.SipPayment]: 'consent',

  /*
    Setup is over: one past the last rung, so every segment reads as completed.
    The celebration screen currently renders `StoryVideo`, which owns its own
    chrome and no `PageHeader`, so nothing draws this today — it is here so the
    finished state is defined rather than accidental.
  */
  [AppRoute.SipFirstSipCongrats]: 'done',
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
  /* Compatibility redirects. They render nothing at all — see their screens. */
  AppRoute.SignupName,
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

/** Path prefixes the flow lives under, for the development-only check. */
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
 * Say so, in development, when a route inside the flow has no answer here.
 *
 * A screen added to setup and forgotten here shows no bar and raises nothing —
 * the silent failure this whole map exists to prevent. Only routes declared in
 * {@link AppRoute} are checked, so a concrete path filled in from a dynamic
 * pattern never trips it.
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

  const group = typeof entry === 'function' ? entry(params) : entry;
  const journey =
    parseSipSetupJourneyParam(params[SIP_SETUP_JOURNEY_PARAM]) ??
    DEFAULT_SIP_SETUP_JOURNEY;
  return resolveSipSetupStepPosition(group, journey);
}
