import {
  DEFAULT_HOME_SCREEN,
  HOME_SCREEN_PARAM,
  type HomeScreenKey,
} from '@/lib/home/home-screen';
import {
  SIP_LIVE_ENTRY_QUERY_PARAM,
  SIP_LIVE_ORDER_QUERY_PARAM,
  type SipLiveEntry,
} from '@/lib/wealth/sip-live-entry';
import type { Href } from 'expo-router';

/**
 * Central route registry — the single source of truth for navigation targets.
 *
 * {@link AppRoute} lists every routable screen in `app/`. Reference it instead
 * of inline path strings so a route rename is one edit and a typo is a compile
 * error rather than a blank screen.
 *
 * Routes with a path parameter are listed here as their Expo Router pattern.
 * A pattern is not navigable on its own — build a concrete target with the
 * matching helper at the bottom of this file.
 */
export enum AppRoute {
  // ── Home / launch ─────────────────────────────────────────────────────────
  /**
   * Launch route and the one authenticated home screen. Invest, Borrow and
   * Refer are states of it — build a target with {@link homeRoute}.
   */
  Home = '/',
  /**
   * Legacy referral route. Kept resolvable for links minted before the home
   * shell existed; it redirects to `homeRoute('refer')`. Never navigate here.
   */
  Rewards = '/rewards',
  /**
   * Landing target of a shared referral link, as an App Link / Universal Link.
   * It captures the code and hands straight back to {@link Home}; nothing is
   * ever navigated here from inside the app.
   */
  Invite = '/invite',
  /**
   * The path-segment form of the same referral link (`/invite/ABC123`). Pattern
   * — it is a capture-and-redirect shim, never a navigation target.
   */
  InvitePath = '/invite/[code]',
  /**
   * v1's campaign landing path, kept resolvable. Every push campaign and
   * marketing link minted against `mobile-app-BM` points at
   * `https://blinkmoney.in/open?...`, and those links outlive the store update
   * — dropping the route would turn each one into a 404 on iOS and a browser
   * tab on Android. It only normalises its parameters and redirects; never
   * navigate here from inside the app.
   */
  Open = '/open',
  /**
   * The path-segment form of the same v1 route (`/open/refer`). Pattern — it is
   * a redirect shim, never a navigation target; build real targets with
   * {@link homeRoute}.
   */
  OpenPath = '/open/[...slug]',
  /**
   * Magic-link login. Landing target of a link we mint for one person and send
   * over email, SMS or push — it carries that person's user id and a token and
   * signs them in with no OTP. Never navigated to from inside the app; the
   * screen hands straight back to {@link Home} once the session is installed.
   */
  AppLogin = '/app-login',

  // ── Signup / onboarding ───────────────────────────────────────────────────
  /** Number entry is where an unauthenticated launch lands; there is no
   *  welcome screen in front of it. */
  SignupVerifyMobile = '/signup/verify/mobile',
  SignupWelcome = '/signup/welcome',
  /**
   * Removed step, kept resolvable for one release. The full name is captured on
   * {@link SignupPanDetails}; this path only redirects to {@link Home}, which
   * decides where an unfinished user belongs. Never navigate here.
   */
  SignupName = '/signup/name',
  /**
   * Removed step, kept resolvable for one release. Signup has no product choice
   * — every incomplete user is investment-first — and this path only redirects
   * to {@link Home}. Never navigate here.
   */
  SignupIntent = '/signup/intent',
  SignupVerifyEmail = '/signup/verify/email',
  /** PAN, the full name it is verified against, and the date of birth. */
  SignupPanDetails = '/signup/verify/pan/details',

  // ── Profile / support ─────────────────────────────────────────────────────
  Profile = '/profile',
  ProfileUserDetails = '/profile/user-details',
  ProfileAbout = '/profile/about',
  ProfileTerms = '/profile/terms',
  HelpCenter = '/help-center',

  // ── Wealth: portfolio ────────────────────────────────────────────────────
  WealthSipList = '/wealth/sip/list',
  WealthConfirmedOrders = '/wealth/sip/confirmed',
  /** Compatibility-only path; redirects to {@link homeRoute} History. */
  WealthTransactions = '/wealth/transactions',
  /** Pattern — use {@link transactionDetailsRoute}. */
  WealthTransactionDetails = '/wealth/transactions/[transactionId]',
  WealthWithdraw = '/wealth/withdraw',
  WealthWithdrawAmount = '/wealth/withdraw/amount',
  WealthWithdrawConfirm = '/wealth/withdraw/confirm',
  WealthWithdrawConsent = '/wealth/withdraw/consent',
  /** Pattern — use {@link sipDetailsRoute}. */
  WealthSipDetails = '/wealth/sip/details/[sipId]',
  /** Pattern — use {@link sipCancellationRoute}. */
  WealthSipCancel = '/wealth/sip/cancel/[sipId]',
  /** Pattern — use {@link sipCancellationReasonRoute}. */
  WealthSipCancelReason = '/wealth/sip/cancel/reason/[sipId]',
  /** Pattern — use {@link fundDetailsRoute}. */
  WealthFundDetails = '/wealth/fund/[isin]',

  // ── Borrow (LAMF) ─────────────────────────────────────────────────────────
  /**
   * Legacy unlock-credit route. Kept resolvable for links minted before the
   * home shell existed; it redirects to `homeRoute('borrow')`. Never navigate
   * here.
   */
  BorrowUnlock = '/lamf/loan/unlock',

  // ── Wealth: SIP setup ─────────────────────────────────────────────────────
  /**
   * The additional-details step, in flow order: address → personal →
   * compliance. Each screen is shown only when the backend still asks for
   * something it owns — see `ADDITIONAL_DETAILS_STEP_ROUTES`.
   */
  WealthAdditionalDetailsAddress = '/wealth/additional-details/address',
  WealthAdditionalDetails = '/wealth/additional-details',
  WealthAdditionalDetailsCompliance = '/wealth/additional-details/compliance',
  WealthBankAccountAdd = '/wealth/bank-account/add',
  SipBankAccountSelect = '/wealth/sip/bank-account/select',
  /**
   * AutoPay, in five screens and nothing else:
   * init → authorize → (success | failed), plus {@link SipOrderFailed} for the
   * separate case of the *order* ending. Anything else in this flow is a
   * redirect endpoint, not a screen.
   */
  SipBankAccountMandate = '/wealth/sip/bank-account/mandate',
  SipBankAccountMandateAuthorize = '/wealth/sip/bank-account/mandate/authorize',
  SipBankAccountMandateSuccess = '/wealth/sip/bank-account/mandate/success',
  SipBankAccountMandateFailed = '/wealth/sip/bank-account/mandate/failed',
  /**
   * The *order* ended — `order_failed` or `order_cancelled`, never a declined
   * mandate, which has its own screen. Reached from the mandate step and, for a
   * one-time order, from the payment step.
   */
  SipOrderFailed = '/wealth/sip/order-failed',
  /**
   * The *order* is live. The consent flow renders this screen inline as its
   * last step; this route is how it is reached again afterwards, from the
   * recent-orders carousel on invest home.
   */
  SipOrderLive = '/wealth/sip/order-live',
  /** Return URL the bank redirects to after AutoPay authorisation. */
  SipBankAccountMandateVerify = '/wealth/sip/bank-account/mandate/verify',
  /** Existing core-server callback contract; keep this exact path routable. */
  SipBankAccountMandateCallback = '/wealth/sip/bank-account/verify-mandate',
  WealthKycDigilocker = '/wealth/kyc/digilocker',
  WealthKycDigilockerRedirect = '/wealth/kyc/digilocker/redirect',
  WealthKycSignature = '/wealth/kyc/signature',
  SipCreate = '/wealth/sip/create',
  /**
   * Investor-readiness gate — the pass-through between "details are complete"
   * and the KYC/consent tail. Runs `POST /wealth/pre-verification`, which is
   * what re-enters core-server's FP onboarding chain.
   */
  SipReadiness = '/wealth/sip/readiness',
  SipConsent = '/wealth/sip/consent',
  /**
   * Payment for a one-time order — the hub that requests the checkout link,
   * hands off to it and reads the verdict back. Only lumpsum orders reach it:
   * a monthly SIP is debited by the mandate, and core-server refuses to mint a
   * link for one.
   */
  SipPayment = '/wealth/sip/payment',
  /**
   * Where the payment provider's postback lands. Existing core-server contract
   * — it is `@Redirect()`ed to `${frontendDomain}/wealth/sip/payment-status`,
   * as HTTPS rather than a custom scheme — so keep this exact path routable for
   * the same reason {@link SipBankAccountMandateCallback} is kept.
   */
  SipPaymentStatus = '/wealth/sip/payment-status',
  SipFirstSipCongrats = '/wealth/sip/first-sip-congrats',
  WealthKycVerifyWebView = '/webview/wealth/kyc/verify',
}

/** Routes that carry a path parameter and cannot be navigated to directly. */
export type AppRoutePattern =
  | AppRoute.InvitePath
  | AppRoute.OpenPath
  | AppRoute.WealthSipDetails
  | AppRoute.WealthSipCancel
  | AppRoute.WealthSipCancelReason
  | AppRoute.WealthFundDetails
  | AppRoute.WealthTransactionDetails;

/** Every route that is navigable as-is. */
export type StaticAppRoute = Exclude<AppRoute, AppRoutePattern>;

/**
 * Cast a route to the `Href` expo-router expects.
 *
 * Only static routes are accepted: a pattern still containing a dynamic
 * segment would navigate to a literal path that does not exist.
 */
export const href = (route: StaticAppRoute): Href => route as Href;

const r = (path: string): Href => path as Href;

export type RouteSearchParams = Record<string, string | string[] | undefined>;

/** Add search parameters to a current route without retyping its pathname. */
export const routeWithSearchParams = (
  target: Href,
  params: RouteSearchParams,
): Href => {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      value.forEach((item) => query.append(key, item));
    } else if (value != null) {
      query.append(key, value);
    }
  }
  const encoded = query.toString();
  if (!encoded) return target;
  return r(
    `${String(target)}${String(target).includes('?') ? '&' : '?'}${encoded}`,
  );
};

/** Fill one dynamic path segment with a real value. */
const withParam = (
  pattern: AppRoutePattern,
  param: 'sipId' | 'isin' | 'transactionId',
  value: string,
): Href => r(pattern.replace(`[${param}]`, encodeURIComponent(value)));

// ── Parameterised routes ────────────────────────────────────────────────────

/**
 * Home, in one of its three states.
 *
 * The only way to reach a dashboard: Invest, Borrow and Refer are query states
 * of `/`, not routes, so any part of the app — a post-flow redirect, a
 * notification, a deep link — sends the user straight to the section it means
 * and the shell renders it on arrival, with no intermediate screen.
 */
export const homeRoute = (screen: HomeScreenKey = DEFAULT_HOME_SCREEN): Href =>
  routeWithSearchParams(href(AppRoute.Home), { [HOME_SCREEN_PARAM]: screen });

/**
 * History home tab, optionally pre-filtered.
 *
 * `type` is a `TransactionDisplayType`, `status` a `TransactionDisplayStatus`;
 * `from`/`to` are inclusive IST day bounds as `YYYY-MM-DD`. Every filter here
 * is one the History drawer also offers, so what the link opens is exactly
 * what the user could have set.
 */
export const historyRoute = (params?: {
  orderId?: string;
  type?: string;
  status?: string;
  from?: string;
  to?: string;
}): Href =>
  routeWithSearchParams(homeRoute('history'), {
    orderId: params?.orderId || undefined,
    type: params?.type || undefined,
    status: params?.status || undefined,
    from: params?.from || undefined,
    to: params?.to || undefined,
  });

/**
 * Normalize the legacy transactions URL. Its client-computed type filter is no
 * longer supported; an order deep link remains precise and backend-backed.
 */
export const historyRouteFromSearchParams = (params: {
  orderId?: string | string[];
  type?: string | string[];
}): Href => {
  const first = (value: string | string[] | undefined): string =>
    Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
  const orderId = first(params.orderId).trim();

  return historyRoute({ orderId });
};

/**
 * Help centre, carrying the screen to return to.
 *
 * It is opened from three unrelated places — the dashboard, the withdraw flow
 * and profile — so Back has to land on the caller by name. A pop resolves
 * differently depending on how the caller itself was reached, and a signup user
 * sent to Profile would be bounced straight back out.
 */
export const helpCenterRoute = (returnTo: Href): Href =>
  routeWithSearchParams(href(AppRoute.HelpCenter), {
    returnTo: String(returnTo),
  });

/** Email verify, carrying the post-verify redirect target. */
export const verifyEmailRoute = (params: { redirect: Href }): Href =>
  r(
    `${AppRoute.SignupVerifyEmail}?redirect=${encodeURIComponent(String(params.redirect))}`,
  );

/**
 * Fund details for a given ISIN. The backend looks ISINs up exactly, so the
 * canonical uppercase form is what travels in the path.
 */
export const fundDetailsRoute = (
  isin: string,
  params?: {
    /** Order this fund was opened from, so the screen's back lands there. */
    sipId?: string | null;
  },
): Href => {
  const base = withParam(
    AppRoute.WealthFundDetails,
    'isin',
    isin.trim().toUpperCase(),
  );
  return params?.sipId
    ? routeWithSearchParams(base, { sipId: params.sipId })
    : base;
};

/**
 * One transaction's detail screen.
 *
 * The id is the provider id the list row carries (`mfp_…` for a purchase,
 * `mfr_…` for a redemption) — core-server resolves which kind it is, so the
 * route needs no `type` of its own and cannot disagree with the backend about
 * what it is opening.
 */
export const transactionDetailsRoute = (
  transactionId: string,
  params?: { returnTo?: Href | null },
): Href => {
  const base = withParam(
    AppRoute.WealthTransactionDetails,
    'transactionId',
    transactionId.trim(),
  );
  return params?.returnTo
    ? routeWithSearchParams(base, { returnTo: String(params.returnTo) })
    : base;
};

/**
 * Details for an existing SIP investment order.
 *
 * `returnTo` names the screen that opened it, for the same reason
 * {@link helpCenterRoute} carries one: the page is opened from the dashboard,
 * from the full SIP list, and from every setup screen that hands a locked order
 * back — and Back belongs somewhere different for each. Without it the page
 * always sent users to the dashboard, so opening a SIP from the list and
 * pressing Back skipped the list entirely.
 */
export const sipDetailsRoute = (
  sipId: string,
  params?: { returnTo?: Href | null },
): Href => {
  const base = withParam(AppRoute.WealthSipDetails, 'sipId', sipId);
  return params?.returnTo
    ? routeWithSearchParams(base, { returnTo: String(params.returnTo) })
    : base;
};

/**
 * The live-order screen for one order, told how it was reached.
 *
 * The entry is part of the URL rather than screen state so the variant survives
 * a reload, a restored route and a notification deep link — all of which land
 * here with nothing but the address to go on.
 */
export const sipOrderLiveRoute = (
  investmentOrderId: string,
  from?: SipLiveEntry,
): Href =>
  routeWithSearchParams(href(AppRoute.SipOrderLive), {
    [SIP_LIVE_ORDER_QUERY_PARAM]: investmentOrderId.trim() || undefined,
    [SIP_LIVE_ENTRY_QUERY_PARAM]: from,
  });

/** Read a `returnTo` back off a route. Undefined when the route omits it. */
export const parseReturnToParam = (
  value: string | string[] | undefined,
): Href | undefined => {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim();
  // Only in-app paths: a `returnTo` is a navigation target, and anything that
  // is not a rooted path could point the app out of itself.
  if (!raw || !raw.startsWith('/')) return undefined;
  return r(raw);
};

/**
 * Cancellation screen for an existing SIP investment order.
 *
 * The order id and nothing else. The amount, cadence and invested value used to
 * ride along in the query string, which made the screen's figures a snapshot
 * taken by whichever caller happened to build the link — and a stale or partial
 * one for a deep link, a restored session, or a caller that simply forgot a
 * param. The screen reads the order itself, off the same warm cache.
 */
export const sipCancellationRoute = (sipId: string): Href =>
  withParam(AppRoute.WealthSipCancel, 'sipId', sipId);

/**
 * Reason step of the cancellation, and the screen that actually cancels.
 *
 * Only reachable from {@link sipCancellationRoute}, which is where the user
 * reads what cancelling costs and acknowledges it. The order id is all it
 * carries: the reason itself is picked on the screen, and nothing about the
 * plan is restated there.
 */
export const sipCancellationReasonRoute = (sipId: string): Href =>
  withParam(AppRoute.WealthSipCancelReason, 'sipId', sipId);
