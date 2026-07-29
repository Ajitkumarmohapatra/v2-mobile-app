import type { Href } from 'expo-router';

/**
 * Central route registry — the single source of truth for navigation targets.
 *
 * {@link AppRoute} lists every routable screen in `app/`. Reference it instead
 * of inline path strings so a route rename is one edit and a typo is a compile
 * error rather than a blank screen.
 *
 * Routes with a path parameter are listed here as their *pattern* (the literal
 * `[id]` form Expo Router uses). A pattern is not navigable on its own — build
 * a concrete target with the matching helper at the bottom of this file.
 */
export enum AppRoute {
  /** Launch route — decides where a returning user lands. */
  Root = '/',

  // ── Signup / onboarding ───────────────────────────────────────────────────
  Signup = '/signup',
  SignupVerifyMobile = '/signup/verify/mobile',
  SignupName = '/signup/name',
  SignupIntent = '/signup/intent',
  SignupVerifyEmail = '/signup/verify/email',
  SignupPanDetails = '/signup/verify/pan/details',

  // ── Home ──────────────────────────────────────────────────────────────────
  Home = '/',

  // ── Profile / support ─────────────────────────────────────────────────────────────
  Profile = '/profile',
  ProfileUserDetails = '/profile/user-details',
  ProfileAbout = '/profile/about',
  ProfileTerms = '/profile/terms',
  HelpCenter = '/help-center',

  // ── Wealth: portfolio ────────────────────────────────────────────────────
  WealthTransactions = '/wealth/transactions',
  WealthWithdraw = '/wealth/withdraw',
  WealthWithdrawAmount = '/wealth/withdraw/amount',
  WealthWithdrawConsent = '/wealth/withdraw/consent',
  WealthWithdrawFolioSelect = '/wealth/withdraw/folio/select',
  /** Pattern — use {@link sipDetailsRoute}. */
  WealthSipDetails = '/wealth/sip/details/[sipId]',
  /** Pattern — use {@link sipCancellationRoute}. */
  WealthSipCancel = '/wealth/sip/cancel/[sipId]',
  /** Pattern — use {@link fundDetailsRoute}. */
  WealthFundDetails = '/wealth/fund/[isin]',

  // ── Borrow (LAMF) ─────────────────────────────────────────────────────────
  /** Unlock-credit screen — borrow users land here after bank setup. */
  BorrowUnlock = '/lamf/loan/unlock',

  // ── Wealth: SIP setup ─────────────────────────────────────────────────────
  SipAdditionalDetails = '/wealth/additional-details/compliance',
  SipAdditionalDetailsPersonal = '/wealth/additional-details',
  WealthBankAccountAdd = '/wealth/bank-account/add',
  SipBankAccountSelect = '/wealth/sip/bank-account/select',
  SipBankAccountMandate = '/wealth/sip/bank-account/mandate',
  SipBankAccountMandateCreate = '/wealth/sip/bank-account/mandate/create',
  /** Return URL the bank redirects to after AutoPay authorisation. */
  SipBankAccountMandateVerify = '/wealth/sip/bank-account/mandate/verify',
  WealthKycDigilocker = '/wealth/kyc/digilocker',
  WealthKycDigilockerRedirect = '/wealth/kyc/digilocker/redirect',
  WealthKycSignature = '/wealth/kyc/signature',
  SipCreate = '/wealth/sip/create',
  SipConsent = '/wealth/sip/consent',
  WealthKycVerifyWebView = '/webview/wealth/kyc/verify',
}

/**
 * Path prefixes for whole sections of the app.
 *
 * These are not routes — nothing renders at `/wealth/sip` — so they are kept
 * out of {@link AppRoute}. Use them for `pathname.startsWith(...)` checks.
 */
export const ROUTE_PREFIX = {
  signup: AppRoute.Signup,
  home: AppRoute.Root,
  borrow: '/lamf',
  /** SIP setup — the light-only continuation of onboarding. */
  sip: '/wealth/sip',
} as const;

/** Routes that carry a path parameter and cannot be navigated to directly. */
export type AppRoutePattern =
  | AppRoute.WealthSipDetails
  | AppRoute.WealthSipCancel
  | AppRoute.WealthFundDetails;

/** Every route that is navigable as-is. */
export type StaticAppRoute = Exclude<AppRoute, AppRoutePattern>;

/**
 * Cast a route to the `Href` expo-router expects.
 *
 * Only static routes are accepted: a pattern still containing `[id]` would
 * navigate to a literal path that does not exist.
 */
export const href = (route: StaticAppRoute): Href => route as Href;

const r = (path: string): Href => path as Href;

export type RouteSearchParams = Record<string, string | string[] | undefined>;

/** Preserve search params while redirecting an old route to its canonical URL. */
export const appendSearchParams = (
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

export const routeWithParams = (
  route: StaticAppRoute,
  params: RouteSearchParams,
): Href => appendSearchParams(href(route), params);

/** Fill one dynamic path segment with a real value. */
const withParam = (
  pattern: AppRoutePattern,
  param: 'sipId' | 'isin',
  value: string,
): Href => r(pattern.replace(`[${param}]`, encodeURIComponent(value)));

// ── Parameterised routes ────────────────────────────────────────────────────

/** Email verify, carrying the post-verify redirect target. */
export const verifyEmailRoute = (params: { redirect: Href }): Href =>
  r(
    `${AppRoute.SignupVerifyEmail}?redirect=${encodeURIComponent(String(params.redirect))}`,
  );

/**
 * Fund details for a given ISIN. The backend looks ISINs up exactly, so the
 * canonical uppercase form is what travels in the path.
 */
export const fundDetailsRoute = (isin: string): Href =>
  withParam(AppRoute.WealthFundDetails, 'isin', isin.trim().toUpperCase());

/** Details for an existing SIP investment order. */
export const sipDetailsRoute = (sipId: string): Href =>
  withParam(AppRoute.WealthSipDetails, 'sipId', sipId);

/** Cancellation screen for an existing SIP investment order. */
export const sipCancellationRoute = (
  sipId: string,
  params?: {
    dailyAmount?: string;
    investedValue?: string;
    streakDays?: string;
  },
): Href => {
  const base = String(withParam(AppRoute.WealthSipCancel, 'sipId', sipId));
  const query = new URLSearchParams(
    Object.entries(params ?? {}).filter(
      (entry): entry is [string, string] => entry[1] != null,
    ),
  ).toString();
  return r(`${base}${query ? `?${query}` : ''}`);
};

/** Wealth transactions with optional SIP/fund filters preselected. */
export const wealthTransactionsRoute = (params?: {
  fund?: string;
  orderId?: string;
}): Href => {
  const query = [
    params?.fund ? `fund=${encodeURIComponent(params.fund)}` : '',
    params?.orderId ? `orderId=${encodeURIComponent(params.orderId)}` : '',
  ]
    .filter(Boolean)
    .join('&');
  return r(`${AppRoute.WealthTransactions}${query ? `?${query}` : ''}`);
};
