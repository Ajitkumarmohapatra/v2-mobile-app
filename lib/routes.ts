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
  Home = '/home',
  /** Pattern — use {@link fundDetailsByIdRoute}. */
  HomeFundDetail = '/home/fund/[id]',
  /** Pattern — use {@link cancelFundRoute}. */
  HomeFundCancel = '/home/fund/cancel/[id]',
  HomeWithdraw = '/home/withdraw',
  HomeWithdrawAmount = '/home/withdraw/amount',
  HomeWithdrawOtp = '/home/withdraw/otp',
  HomeWithdrawSelectFolios = '/home/withdraw/select-folios',

  // ── Profile / support ─────────────────────────────────────────────────────────────
  Profile = '/profile',
  ProfileUserDetails = '/profile/user-details',
  ProfileAbout = '/profile/about',
  ProfileTerms = '/profile/terms',
  HelpCenter = '/help-center',

  // ── Wealth: portfolio ────────────────────────────────────────────────────
  WealthTransactions = '/wealth/transactions',

  // ── Borrow (LAMF) ─────────────────────────────────────────────────────────
  /** Unlock-credit screen — borrow users land here after bank setup. */
  BorrowUnlock = '/borrow/unlock',

  // ── Wealth: SIP setup ─────────────────────────────────────────────────────
  SipAdditionalDetails = '/wealth/sip/additional-details',
  SipAdditionalDetailsPersonal = '/wealth/sip/additional-details/personal',
  SipBankAccountAdd = '/wealth/sip/bank-account/add',
  SipBankAccounts = '/wealth/sip/bank-account/accounts',
  SipBankAccountMandate = '/wealth/sip/bank-account/mandate',
  SipBankAccountMandateAuthorize = '/wealth/sip/bank-account/mandate/authorize',
  /** Return URL the bank redirects to after AutoPay authorisation. */
  SipBankAccountVerifyMandate = '/wealth/sip/bank-account/verify-mandate',
  SipDigilocker = '/wealth/sip/digilocker',
  SipDigilockerRedirect = '/wealth/sip/digilocker/redirect',
  SipDigilockerSignature = '/wealth/sip/digilocker/signature',
  SipInvestCreate = '/wealth/sip/invest/create',
  SipInvestConfirm = '/wealth/sip/invest/confirm',
  /** Legacy `?isin=` entry point — redirects to {@link WealthFundDetails}. */
  SipInvestFundDetails = '/wealth/sip/invest/fund-details',
  /** Pattern — use {@link fundDetailsRoute}. */
  WealthFundDetails = '/wealth/funds/[isin]/details',
}

/**
 * Path prefixes for whole sections of the app.
 *
 * These are not routes — nothing renders at `/wealth/sip` — so they are kept
 * out of {@link AppRoute}. Use them for `pathname.startsWith(...)` checks.
 */
export const ROUTE_PREFIX = {
  signup: AppRoute.Signup,
  home: AppRoute.Home,
  borrow: '/borrow',
  /** SIP setup — the light-only continuation of onboarding. */
  sip: '/wealth/sip',
} as const;

/** Routes that carry a path parameter and cannot be navigated to directly. */
export type AppRoutePattern =
  | AppRoute.HomeFundDetail
  | AppRoute.HomeFundCancel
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

/** Fill a pattern's `[id]` with a real value, so the path is never retyped. */
const withId = (pattern: AppRoutePattern, id: string): Href =>
  r(pattern.replace('[id]', encodeURIComponent(id)));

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
  r(
    AppRoute.WealthFundDetails.replace(
      '[isin]',
      encodeURIComponent(isin.trim().toUpperCase()),
    ),
  );

/** Holding detail for a fund the user owns. */
export const fundDetailsByIdRoute = (id: string): Href =>
  withId(AppRoute.HomeFundDetail, id);

/** Cancel-SIP screen for a given holding. */
export const cancelFundRoute = (id: string): Href =>
  withId(AppRoute.HomeFundCancel, id);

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
