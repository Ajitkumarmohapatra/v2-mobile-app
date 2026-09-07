import {
  DEFAULT_SIP_SETUP_JOURNEY,
  DEFAULT_SIP_SETUP_ORDER_KIND,
  SIP_SETUP_JOURNEY_PARAM,
  SIP_SETUP_TOTAL_STEPS,
  parseSipSetupJourneyParam,
  resolveSipSetupStepPosition,
  type SipSetupJourney,
  type SipSetupOrderKind,
  type SipSetupStepGroup,
  type SipSetupStepPosition,
} from '@/lib/navigation/flow-step-policy';
import { AppRoute } from '@/lib/routes';

export {
  DEFAULT_SIP_SETUP_JOURNEY,
  DEFAULT_SIP_SETUP_ORDER_KIND,
  SIP_SETUP_JOURNEY_PARAM,
  SIP_SETUP_TOTAL_STEPS,
  parseSipSetupJourneyParam,
  type SipSetupJourney,
  type SipSetupOrderKind,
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

  /*
    Adding an account and choosing one are the same rung.

    They used to differ: onboarding's add-bank was the last onboarding step and
    the list was SIP step 2, so the screen had to read `from=select` to tell
    which bar it was on. With one ladder per journey they are both simply "link
    a bank", and the entry marker — which `resolveAddBankBackHref` still needs
    for Back — no longer decides anything here.
  */
  [AppRoute.WealthBankAccountAdd]: 'bank',
  [AppRoute.SipBankAccountSelect]: 'bank',

  /* AutoPay, and the states it comes back in. Recurring orders only. */
  [AppRoute.SipBankAccountMandate]: 'mandate',
  [AppRoute.SipBankAccountMandateAuthorize]: 'mandate',
  [AppRoute.SipBankAccountMandateSuccess]: 'mandate',
  [AppRoute.SipBankAccountMandateFailed]: 'mandate',

  /*
    The consent OTP: the last rung of a recurring order, and the second to last
    of a one-time one, which still has to be paid for. The only rung whose
    number depends on which kind of order this is.
  */
  [AppRoute.SipConsent]: 'consent',

  /*
    Paying for a one-time order. A recurring order is debited by its mandate and
    never sees this screen, which is why it earns a rung of its own rather than
    sharing consent's — that sharing is what used to leave one-time orders a
    step short at the end.
  */
  [AppRoute.SipPayment]: 'payment',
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
  AppRoute.SignupWelcome,
  /* Compatibility redirects. They render nothing at all — see their screens. */
  AppRoute.SignupName,
  AppRoute.SignupIntent,

  /*
    Everything the readiness gate decides screen by screen.

    Address, personal details, compliance answers and identity KYC are shown
    only while the backend still wants that particular thing, so most orders
    walk past some or all of them. Numbering them made the bar promise work that
    usually never came, and left two users on the same screen disagreeing about
    how far along they were. They are part of setup; they are not a countable
    step in it.
  */
  AppRoute.SipReadiness,
  AppRoute.WealthAdditionalDetailsAddress,
  AppRoute.WealthAdditionalDetails,
  AppRoute.WealthAdditionalDetailsCompliance,
  AppRoute.WealthKycDigilocker,
  AppRoute.WealthKycDigilockerRedirect,
  AppRoute.WealthKycSignature,

  /*
    Setup is over on all three, so there is no progress left to report — a bar
    on a receipt answers a question the user has stopped asking.

    `SipConsent` renders the same celebration inline once the OTP succeeds, and
    a route cannot tell that state from the OTP that preceded it, so the screen
    opts out of the bar itself — see `InvestmentSuccessScreen`.
  */
  AppRoute.SipOrderLive,
  AppRoute.SipFirstSipCongrats,
  AppRoute.SipOrderFailed,

  /* Redirect endpoints and chrome-free takeovers, not screens. */
  AppRoute.SipBankAccountMandateVerify,
  AppRoute.SipBankAccountMandateCallback,
  AppRoute.SipPaymentStatus,
  AppRoute.WealthKycVerifyWebView,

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
  /**
   * Recurring or one-time, when the caller knows.
   *
   * Only the consent rung reads it, and only because AutoPay sits before the
   * consent OTP while a payment sits after it. Every other screen either has the
   * same number in both ladders or names the kind by existing at all, so a
   * caller that cannot answer is not blocked — it just leaves consent on the
   * recurring reading, which can be off by one rung and never backwards.
   */
  orderKind: SipSetupOrderKind = DEFAULT_SIP_SETUP_ORDER_KIND,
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
  return resolveSipSetupStepPosition(group, journey, orderKind);
}
