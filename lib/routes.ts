import type { Href } from 'expo-router';

/**
 * Central route registry — the single source of truth for navigation targets.
 * Use these instead of inline `'/path' as Href` string literals so a route
 * rename is one edit, and callers never hand-cast to `Href`.
 */
const r = (path: string): Href => path as Href;

export const ROUTES = {
  home: r('/home'),
  homeWithdraw: r('/home/withdraw'),
  homeWithdrawAmount: r('/home/withdraw/amount'),
  homeWithdrawOtp: r('/home/withdraw/otp'),
  homeWithdrawSelectFolios: r('/home/withdraw/select-folios'),

  signup: r('/signup'),
  signupVerifyMobile: r('/signup/verify/mobile'),
  signupName: r('/signup/name'),
  signupIntent: r('/signup/intent'),

  panDetails: r('/signup/verify/pan/details'),

  /** LAMF unlock-credit screen — borrow users land here after bank setup. Stub. */
  borrowUnlock: r('/wealth/borrow/unlock'),

  sipAdditionalDetails: r('/wealth/sip/additional-details'),
  sipAdditionalDetailsPersonal: r('/wealth/sip/additional-details/personal'),
  bankAccountAdd: r('/wealth/sip/bank-account/add'),
  bankAccounts: r('/wealth/sip/bank-account/accounts'),
  digilocker: r('/wealth/sip/digilocker'),
  investCreate: r('/wealth/sip/invest/create'),
  investConfirm: r('/wealth/sip/invest/confirm'),
  investFundDetails: r('/wealth/sip/invest/fund-details'),
} as const;

/** Email verify, carrying the post-verify redirect target. */
export const verifyEmailRoute = (params: { redirect: Href }): Href =>
  r(`/signup/verify/email?redirect=${String(params.redirect)}`);

export const fundDetailsRoute = (isin: string): Href =>
  r(`/wealth/sip/invest/fund-details?isin=${encodeURIComponent(isin)}`);
