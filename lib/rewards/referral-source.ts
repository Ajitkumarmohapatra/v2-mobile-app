import { canonicalReferralCode } from '@/api/services/rewards';
import type { UTMParams } from '@/api/types/lead.types';
import { parseUtmParams } from '@/lib/attribution/utm';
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

/**
 * True when a raw parameter value is already shaped like a referral code.
 *
 * `canonicalReferralCode` strips every non-alphanumeric and truncates, so it
 * turns *any* text into a plausible code — Meta's encrypted `utm_content`
 * (`{"app":"974431495457252",...}`) canonicalises to `APP974`, and accepting
 * that would claim a bogus referral on every Meta-attributed install. Requiring
 * the value to be alphanumeric before canonicalising is what separates a code
 * somebody put in the link from a token that merely contains letters.
 */
function isCodeShaped(rawValue: string | undefined): boolean {
  const trimmed = rawValue?.trim() ?? '';
  return trimmed.length > 0 && /^[a-zA-Z0-9]+$/.test(trimmed);
}

/** First recognised referral key carrying a usable code. */
export function referralCodeFromParams(params: Record<string, string>): string {
  for (const key of REFERRAL_CODE_PARAM_KEYS) {
    if (!isCodeShaped(params[key])) continue;
    const canonical = canonicalReferralCode(params[key]);
    if (canonical) return canonical;
  }
  return '';
}

/**
 * UTM fields, in the shape `POST /leads` already expects.
 *
 * Parsed from the raw query rather than from the `parseQueryParams` output
 * above: that one decodes `+` as a space, which is right for a referral code
 * and destructive for the base64 inside Meta's `utm_content`. Campaign
 * parameters therefore get their own pass — see `lib/attribution/utm`.
 */
function utmFromQuery(query: string): UTMParams | null {
  return parseUtmParams(query);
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
 * Path of a link, as a list of segments, with the scheme and host removed.
 *
 * A custom-scheme link has no real authority — `blinkmoney://invite/ABC123`
 * puts what would be a host in the first path position — so the two shapes are
 * unwound separately rather than through a single `new URL()`, which this file
 * avoids for the reasons in {@link queryStringOf}.
 */
function pathSegmentsOf(url: string): string[] {
  const withoutHash = url.split('#')[0] ?? '';
  const withoutQuery = withoutHash.split('?')[0] ?? '';

  let rest: string;
  if (withoutQuery.toLowerCase().startsWith('https://')) {
    const afterScheme = withoutQuery.slice('https://'.length);
    const slashAt = afterScheme.indexOf('/');
    rest = slashAt === -1 ? '' : afterScheme.slice(slashAt);
  } else {
    rest = withoutQuery.replace(/^[a-zA-Z][\w+.-]*:(\/\/)?/, '');
  }

  return rest.split('/').filter(Boolean);
}

/**
 * Code carried by the path form of an invite link, `/invite/ABC123`.
 *
 * Declared alongside the query form in the association files, so a hand-written
 * or shortened link in that shape opens the app rather than the browser — and
 * without this it would open the app onto a route with no code in it.
 *
 * Deliberately exact: only `/invite/<code>` with nothing after it is read, so a
 * code cannot be lifted out of an unrelated path that happens to contain the
 * word.
 */
function referralCodeFromPath(url: string): string {
  const segments = pathSegmentsOf(url);
  if (segments.length !== 2) return '';
  if (segments[0]!.toLowerCase() !== 'invite') return '';
  if (!isCodeShaped(segments[1])) return '';
  return canonicalReferralCode(segments[1]!);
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

  const query = queryStringOf(trimmed);
  const params = parseQueryParams(query);
  const code = referralCodeFromParams(params) || referralCodeFromPath(trimmed);
  if (!code) return null;

  return { code, utm: utmFromQuery(query) };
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
  const utm = utmFromQuery(query);
  const code = referralCodeFromParams(params);
  if (!code) return utm ? { code: '', utm } : null;

  return { code, utm };
}
