import { canonicalReferralCode } from '@/api/services/rewards';
import type { UTMParams } from '@/api/types/lead.types';
import { REFERRAL_CODE_PARAM_KEYS } from './referral';

/**
 * Parsing for every way a referral code can reach the app.
 *
 * There are three of them — a Play install referrer, a deep link into an
 * installed app, and the invite page's own query string on web — and they all
 * reduce to the same thing: a query string with a code somewhere in it. Keeping
 * one parser here is what stops the three paths from disagreeing about which
 * key wins or what counts as a code.
 *
 * Nothing here trusts its input. A code that comes out of this file is a
 * well-formed *candidate*; only `GET /referrals/referrer` decides it is real.
 */

/** Where an automatically obtained referral code came from. */
export type ReferralAttributionSource =
  'install_referrer' | 'deep_link' | 'web_query';

/** Hosts an https referral link is accepted from. */
const TRUSTED_HOST_SUFFIX = 'blinkmoney.in';

/** Our own URL scheme, as it appears at the head of a deep link. */
const APP_SCHEME = 'blinkmoney:';

export interface ParsedReferralLink {
  code: string;
  utm: UTMParams | null;
}

function decodeComponent(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '));
  } catch {
    // A malformed escape (`%zz`) throws. The raw text is still better than
    // dropping the whole link on the floor.
    return value;
  }
}

/**
 * Query string of a URL, or `''` when it has none.
 *
 * Hand-rolled rather than `new URL()`: React Native's `URL` is a partial
 * implementation whose `searchParams` support has moved around between
 * versions, and this runs on the very first launch where a throw would take
 * the whole capture with it.
 */
function queryStringOf(url: string): string {
  const withoutHash = url.split('#')[0] ?? '';
  const queryAt = withoutHash.indexOf('?');
  return queryAt === -1 ? '' : withoutHash.slice(queryAt + 1);
}

/**
 * `a=1&b=2` into an object. Later duplicates lose to earlier ones so that a
 * tampered `?ref=REAL&ref=FAKE` cannot displace the first value.
 */
export function parseQueryParams(query: string): Record<string, string> {
  const params: Record<string, string> = {};
  if (!query) return params;

  for (const pair of query.split('&')) {
    if (!pair) continue;
    const equalsAt = pair.indexOf('=');
    const rawKey = equalsAt === -1 ? pair : pair.slice(0, equalsAt);
    const rawValue = equalsAt === -1 ? '' : pair.slice(equalsAt + 1);
    const key = decodeComponent(rawKey).trim();
    if (!key || key in params) continue;
    params[key] = decodeComponent(rawValue).trim();
  }

  return params;
}

/** First recognised referral key carrying a usable code. */
export function referralCodeFromParams(params: Record<string, string>): string {
  for (const key of REFERRAL_CODE_PARAM_KEYS) {
    const canonical = canonicalReferralCode(params[key]);
    if (canonical) return canonical;
  }
  return '';
}

/** UTM fields, in the shape `POST /leads` already expects. */
export function utmFromParams(
  params: Record<string, string>,
): UTMParams | null {
  const utm: UTMParams = {};
  if (params.utm_source) utm.utmSource = params.utm_source;
  if (params.utm_medium) utm.utmMedium = params.utm_medium;
  if (params.utm_campaign) utm.utmCampaign = params.utm_campaign;
  if (params.utm_id) utm.utmId = params.utm_id;
  if (params.utm_term) utm.utmTerm = params.utm_term;
  if (params.utm_content) utm.utmContent = params.utm_content;
  if (params.gclid) utm.gclid = params.gclid;
  return Object.keys(utm).length > 0 ? utm : null;
}

/**
 * True when a link is ours to read a referral code out of.
 *
 * A referral code lifted from somebody else's link is an unrelated code, and
 * silently attributing a signup to it is worse than missing the referral —
 * hence the host check rather than reading `ref=` off whatever arrives.
 */
export function isTrustedReferralLink(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  if (!trimmed) return false;
  if (trimmed.startsWith(APP_SCHEME)) return true;
  if (!trimmed.startsWith('https://')) return false;

  const afterScheme = trimmed.slice('https://'.length);
  const host = (afterScheme.split(/[/?#]/)[0] ?? '')
    .split('@')
    .pop()!
    .split(':')[0]!;
  return (
    host === TRUSTED_HOST_SUFFIX || host.endsWith(`.${TRUSTED_HOST_SUFFIX}`)
  );
}

/**
 * Referral code and UTM carried by a deep link / universal link.
 *
 * Returns `null` for anything that is not one of our links or carries no code,
 * so a caller can never mistake "nothing here" for "clear what you had".
 */
export function parseReferralLink(
  url: string | null | undefined,
): ParsedReferralLink | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!isTrustedReferralLink(trimmed)) return null;

  const params = parseQueryParams(queryStringOf(trimmed));
  const code = referralCodeFromParams(params);
  if (!code) return null;

  return { code, utm: utmFromParams(params) };
}

/**
 * Referral code and UTM carried by a Play install referrer.
 *
 * Play hands back the `referrer` value already decoded, so the input here is a
 * plain `utm_source=referral&referralCode=ABC123` string rather than a URL.
 *
 * @see https://developer.android.com/google/play/installreferrer/library
 */
export function parseInstallReferrer(
  rawReferrer: string | null | undefined,
): ParsedReferralLink | null {
  const raw = rawReferrer?.trim();
  if (!raw) return null;

  // Some Play surfaces hand back a full URL rather than a bare query string.
  const query = raw.includes('?') ? queryStringOf(raw) : raw;
  const params = parseQueryParams(query);
  const utm = utmFromParams(params);
  const code = referralCodeFromParams(params);
  if (!code) return utm ? { code: '', utm } : null;

  return { code, utm };
}
