import {
  REFERRAL_CODE_MIN_LENGTH,
  canonicalReferralCode,
} from '@/api/services/rewards';

/**
 * Origin that serves the invite landing page, the Android App Links
 * `assetlinks.json` and the iOS `apple-app-site-association` file.
 *
 * One constant on purpose: the three artefacts in `public/` and the two native
 * link declarations in `app.json` all have to name the same host, so moving the
 * invite page to another domain is this line plus `app.json`.
 *
 * See `docs/referral-attribution.md` for what has to be published there.
 */
export const REFERRAL_INVITE_ORIGIN = 'https://blinkmoney.in';

/** Path the invite link lands on, both on the web and as a deep link. */
export const REFERRAL_INVITE_PATH = '/invite';

/** Query key the invite page and the deep link read the code out of. */
export const REFERRAL_LINK_PARAM = 'ref';

/**
 * Every query key a referral code is accepted under, in precedence order.
 *
 * `ref` is what we mint. `referralCode` is the spelling the brief uses and what
 * a hand-written link is most likely to carry, and `utm_content` is where the
 * code sits inside a Play `referrer` payload — accepting all three costs
 * nothing and means a link typed by a human still attributes.
 */
export const REFERRAL_CODE_PARAM_KEYS = [
  REFERRAL_LINK_PARAM,
  'referralCode',
  'referral_code',
  'utm_content',
] as const;

/** Play Store listing for the production package. */
const PLAY_STORE_PACKAGE = 'app.blinkmoney.in';
/** App Store id — see `eas.json` `submit.production.ios.ascAppId`. */
const APP_STORE_ID = '6784565367';

/** UTM values stamped on every invite so referral installs are separable. */
const INVITE_UTM_SOURCE = 'referral';
const INVITE_UTM_MEDIUM = 'invite';
const INVITE_UTM_CAMPAIGN = 'referral_invite';

/**
 * The `referrer` payload Google Play hands back to the Install Referrer API.
 *
 * It is itself a query string, and Play returns it *decoded* — so this is
 * built unencoded here and percent-encoded once when it goes onto the Play URL.
 * The code is carried twice, as `utm_content` and as `referralCode`: the former
 * is what Play Console and GA report on, the latter is what the app reads.
 *
 * @see https://developer.android.com/google/play/installreferrer/library
 */
export function playInstallReferrerPayload(
  code: string | null | undefined,
): string {
  const canonical = canonicalReferralCode(code);
  const params = [
    `utm_source=${INVITE_UTM_SOURCE}`,
    `utm_medium=${INVITE_UTM_MEDIUM}`,
    `utm_campaign=${INVITE_UTM_CAMPAIGN}`,
  ];
  if (canonical) {
    params.push(`utm_content=${canonical}`, `referralCode=${canonical}`);
  }
  return params.join('&');
}

/**
 * Play Store listing carrying the referral code through the install.
 *
 * `referrer` is the only officially supported way to get a value across a Play
 * install, which is why the code is not appended as a loose query param.
 */
export function playStoreInviteUrl(code: string | null | undefined): string {
  const referrer = encodeURIComponent(playInstallReferrerPayload(code));
  return `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE}&referrer=${referrer}`;
}

/**
 * App Store listing for an invite.
 *
 * `ct` is an App Store campaign token: it shows up in App Store Connect's
 * acquisition reports and is *not* readable by the app after install. Apple
 * ships no install-referrer equivalent, so this URL measures the click and
 * nothing more — see `docs/referral-attribution.md`.
 */
export function appStoreInviteUrl(code: string | null | undefined): string {
  const canonical = canonicalReferralCode(code);
  const campaign = canonical
    ? `${INVITE_UTM_CAMPAIGN}_${canonical}`
    : INVITE_UTM_CAMPAIGN;
  return `https://apps.apple.com/in/app/id${APP_STORE_ID}?ct=${encodeURIComponent(campaign)}&pt=${encodeURIComponent(INVITE_UTM_SOURCE)}&mt=8`;
}

/**
 * Shareable link for a referral code.
 *
 * Deliberately an https URL on our own domain rather than a store link or the
 * `blinkmoney://` scheme. It has to do three jobs from one string: open the app
 * when it is installed (Android App Link / iOS Universal Link), and otherwise
 * open in a browser that forwards to the right store with the code attached.
 * A store URL cannot do the first and the custom scheme cannot do the second.
 */
export function referralLink(code: string | null | undefined): string {
  const canonical = canonicalReferralCode(code);
  const base = `${REFERRAL_INVITE_ORIGIN}${REFERRAL_INVITE_PATH}`;
  if (!canonical) return base;
  return `${base}?${REFERRAL_LINK_PARAM}=${encodeURIComponent(canonical)}`;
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
