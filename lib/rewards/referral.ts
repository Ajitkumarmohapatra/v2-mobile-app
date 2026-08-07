import {
  REFERRAL_CODE_MIN_LENGTH,
  canonicalReferralCode,
} from '@/api/services/rewards';

/**
 * Where a shared referral link lands.
 *
 * Deliberately a web URL and not the `blinkmoney://` scheme: whoever receives
 * the link does not have the app yet, so it has to open in a browser and carry
 * the code through to the store listing rather than die on an unhandled deep
 * link.
 */
export const REFERRAL_LANDING_URL = 'https://blinkmoney.in';

/** Query key the landing page reads the referrer's code out of. */
export const REFERRAL_LINK_PARAM = 'ref';

/** Shareable link for a referral code. Falls back to the plain landing page. */
export function referralLink(code: string | null | undefined): string {
  const canonical = canonicalReferralCode(code);
  if (!canonical) return REFERRAL_LANDING_URL;
  return `${REFERRAL_LANDING_URL}?${REFERRAL_LINK_PARAM}=${encodeURIComponent(canonical)}`;
}

/**
 * Message handed to the OS share sheet.
 *
 * Written in the referrer's own voice — the share sheet sends it as if they
 * typed it, so anything third-person reads as a forwarded ad.
 */
export function referralShareMessage(code: string | null | undefined): string {
  const canonical = canonicalReferralCode(code);
  return [
    'I invest daily on BlinkMoney — small SIPs into mutual funds, set up in a few minutes.',
    canonical ? `Use my referral code ${canonical} when you sign up.` : null,
    referralLink(canonical),
  ]
    .filter((line): line is string => line !== null)
    .join('\n\n');
}

/**
 * Stand-in code for local builds where the profile response carries no
 * `referralCode` yet.
 *
 * Dev-only on purpose: a fabricated code is not resolvable by
 * `GET /referrals/referrer`, so shipping one would hand the referred friend a
 * code their signup rejects.
 */
export function devFallbackReferralCode(
  userId: string | null | undefined,
): string {
  if (!__DEV__) return '';
  const derived = canonicalReferralCode(userId);
  return derived.length >= REFERRAL_CODE_MIN_LENGTH ? derived : 'BLINK1';
}
