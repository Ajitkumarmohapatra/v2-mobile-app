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

  // ── Borrow (LAMF) ─────────────────────────────────────────────────────────
  /** Unlock-credit screen — borrow users land here after bank setup. */
  BorrowUnlock = '/borrow/unlock',

  // ── Wealth: SIP setup ─────────────────────────────────────────────────────
  SipAdditionalDetails = '/wealth/sip/additional-details',
  SipAdditionalDetailsPersonal = '/wealth/sip/additional-details/personal',
  SipBankAccountAdd = '/wealth/sip/bank-account/add',
  SipBankAccounts = '/wealth/sip/bank-account/accounts',
  SipBankAccountMandate = '/wealth/sip/bank-account/mandate',
  SipDigilocker = '/wealth/sip/digilocker',
  SipDigilockerRedirect = '/wealth/sip/digilocker/redirect',
  SipDigilockerSignature = '/wealth/sip/digilocker/signature',
  SipInvestCreate = '/wealth/sip/invest/create',
  SipInvestConfirm = '/wealth/sip/invest/confirm',
  SipInvestFundDetails = '/wealth/sip/invest/fund-details',
}

/**
 * Path prefixes for whole sections of the app.
 *
 * These are not routes — nothing renders at `/wealth/sip` — so they are kept
 * out of {@link AppRoute}. Use them for `pathname.startsWith(...)` checks.
 */
export const ROUTE_PREFIX = {
  signup: '/signup',
  home: '/home',
  borrow: '/borrow',
  /** SIP setup — the light-only continuation of onboarding. */
  sip: '/wealth/sip',
} as const;

/** Routes that carry a path parameter and cannot be navigated to directly. */
export type AppRoutePattern = AppRoute.HomeFundDetail | AppRoute.HomeFundCancel;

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

/**
 * Href-typed view of {@link AppRoute}, kept for existing call sites.
 *
 * Prefer `href(AppRoute.X)` in new code — it is the same value, but the enum
 * carries the doc comments and shows up in editor autocomplete as a group.
 */
export const ROUTES = {
  root: href(AppRoute.Root),

  signup: href(AppRoute.Signup),
  signupVerifyMobile: href(AppRoute.SignupVerifyMobile),
  signupName: href(AppRoute.SignupName),
  signupIntent: href(AppRoute.SignupIntent),
  signupVerifyEmail: href(AppRoute.SignupVerifyEmail),
  panDetails: href(AppRoute.SignupPanDetails),

  home: href(AppRoute.Home),
  homeWithdraw: href(AppRoute.HomeWithdraw),
  homeWithdrawAmount: href(AppRoute.HomeWithdrawAmount),
  homeWithdrawOtp: href(AppRoute.HomeWithdrawOtp),
  homeWithdrawSelectFolios: href(AppRoute.HomeWithdrawSelectFolios),

  borrowUnlock: href(AppRoute.BorrowUnlock),

  sipAdditionalDetails: href(AppRoute.SipAdditionalDetails),
  sipAdditionalDetailsPersonal: href(AppRoute.SipAdditionalDetailsPersonal),
  bankAccountAdd: href(AppRoute.SipBankAccountAdd),
  bankAccounts: href(AppRoute.SipBankAccounts),
  bankAccountMandate: href(AppRoute.SipBankAccountMandate),
  digilocker: href(AppRoute.SipDigilocker),
  digilockerRedirect: href(AppRoute.SipDigilockerRedirect),
  digilockerSignature: href(AppRoute.SipDigilockerSignature),
  investCreate: href(AppRoute.SipInvestCreate),
  investConfirm: href(AppRoute.SipInvestConfirm),
  investFundDetails: href(AppRoute.SipInvestFundDetails),
} as const;

// ── Parameterised routes ────────────────────────────────────────────────────

/** Email verify, carrying the post-verify redirect target. */
export const verifyEmailRoute = (params: { redirect: Href }): Href =>
  r(`${AppRoute.SignupVerifyEmail}?redirect=${String(params.redirect)}`);

/** Fund details for a given ISIN (query param, not a path param). */
export const fundDetailsRoute = (isin: string): Href =>
  r(`${AppRoute.SipInvestFundDetails}?isin=${encodeURIComponent(isin)}`);

/** Holding detail for a fund the user owns. */
export const fundDetailsByIdRoute = (id: string): Href =>
  r(`/home/fund/${encodeURIComponent(id)}`);

/** Cancel-SIP screen for a given holding. */
export const cancelFundRoute = (id: string): Href =>
  r(`/home/fund/cancel/${encodeURIComponent(id)}`);
