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
  homeWithdrawStatus: r('/home/withdraw/status'),
  homeFundCancelSuccess: r('/home/fund/cancel-success'),

  signup: r('/signup'),
  signupVerifyMobile: r('/signup/verify/mobile'),
  signupName: r('/signup/name'),
  signupIntent: r('/signup/intent'),

  panProcessing: r('/signup/pan/processing'),
  panVerified: r('/signup/pan/verified'),

  sipAdditionalDetails: r('/wealth/sip/additional-details'),
  sipAdditionalDetailsPersonal: r('/wealth/sip/additional-details/personal'),
  bankAccountAdd: r('/wealth/sip/bank-account/add'),
  bankAccountMandateSuccess: r('/wealth/sip/bank-account/mandate-success'),
  digilocker: r('/wealth/sip/digilocker'),
  digilockerProcessing: r('/wealth/sip/digilocker/processing'),
  digilockerVerified: r('/wealth/sip/digilocker/verified'),
  investCreate: r('/wealth/sip/invest/create'),
  investConfirm: r('/wealth/sip/invest/confirm'),
  investFundDetails: r('/wealth/sip/invest/fund-details'),
  investSuccess: r('/wealth/sip/invest/success'),
} as const;

/** Consolidated PAN details screen — `state` picks the manual/confirm variant. */
export const panDetailsRoute = (params: {
  state: 'manual' | 'verify';
  next: 'create' | 'verified';
}): Href =>
  r(`/signup/pan/details?state=${params.state}&next=${params.next}`);

/** Email verify, carrying the post-verify redirect target. */
export const verifyEmailRoute = (params: { redirect: Href }): Href =>
  r(`/signup/verify/email?redirect=${String(params.redirect)}`);
