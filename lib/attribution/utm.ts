import type { UTMParams } from '@/api/types/lead.types';

/**
 * The one parser for campaign parameters, wherever they arrive from.
 *
 * A Play install referrer, a deep link and the web invite page all reduce to a
 * query string, and the backend attribution classifier keys off specific names
 * inside it. Keeping the name mapping here is what stops one entry path from
 * quietly disagreeing with another about what `gclid` is called by the time it
 * reaches `POST /leads`.
 */

const UTM_KEY_MAP = {
  utm_source: 'utmSource',
  utm_medium: 'utmMedium',
  utm_campaign: 'utmCampaign',
  utm_id: 'utmId',
  utm_term: 'utmTerm',
  utm_content: 'utmContent',
  custom_param: 'customParam',
  gclid: 'gclid',
  gbraid: 'gbraid',
  wbraid: 'wbraid',
} as const satisfies Record<string, keyof UTMParams>;

const MAX_UTM_VALUE_LENGTH = 250;

/**
 * Meta forwards its encrypted attribution payload inside `utm_content` as a
 * JSON blob (`{"app":..,"t":..,"source":{"data":"<encrypted>"}}`). It routinely
 * runs past the normal cap, and truncating it corrupts the ciphertext so the
 * backend can never decrypt it. Fields that carry opaque tokens get a cap large
 * enough to be a backstop rather than a limit.
 */
const MAX_TOKEN_VALUE_LENGTH = 4096;

const LONG_VALUE_KEYS = new Set<keyof UTMParams>([
  'utmContent',
  'gclid',
  'gbraid',
  'wbraid',
]);

/**
 * Percent-decode without touching `+`.
 *
 * `+` means a literal plus in a Play referrer and inside Meta's base64 payload;
 * only `application/x-www-form-urlencoded` form bodies give it the "space"
 * meaning. Decoding it as a space here silently corrupts every Meta install.
 */
function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    // A malformed escape (`%zz`) throws. The raw text still attributes better
    // than dropping the parameter.
    return value;
  }
}

function cleanValue(value: string, targetKey: keyof UTMParams): string | null {
  const decoded = safeDecode(value).trim();
  if (!decoded) return null;
  // Google Ads injects "(not set)" / "(not_set)" for campaign fields it does
  // not populate. Drop them so junk never reaches the lead payload and shows up
  // as a campaign name in reporting.
  if (/^\(not[\s_]?set\)$/i.test(decoded)) return null;
  const maxLength = LONG_VALUE_KEYS.has(targetKey)
    ? MAX_TOKEN_VALUE_LENGTH
    : MAX_UTM_VALUE_LENGTH;
  return decoded.slice(0, maxLength);
}

/** Query part of a URL, or the whole string when it is already a query. */
export function toQueryCandidate(rawReferrer: string): string {
  const trimmed = rawReferrer.trim();
  const hashless = trimmed.split('#')[0] ?? '';
  const queryIndex = hashless.indexOf('?');
  return queryIndex >= 0 ? hashless.slice(queryIndex + 1) : hashless;
}

/**
 * `a=1&b=2` into raw (still-encoded) pairs.
 *
 * Hand-rolled rather than `URLSearchParams`: that class decodes `+` as a space
 * by spec, which is the one thing this parser must not do. Later duplicates
 * lose to earlier ones so a tampered `?gclid=REAL&gclid=FAKE` cannot displace
 * the first value.
 */
export function rawQueryPairs(query: string): Map<string, string> {
  const pairs = new Map<string, string>();
  if (!query) return pairs;

  for (const pair of query.split('&')) {
    if (!pair) continue;
    const equalsAt = pair.indexOf('=');
    const rawKey = equalsAt === -1 ? pair : pair.slice(0, equalsAt);
    const rawValue = equalsAt === -1 ? '' : pair.slice(equalsAt + 1);
    const key = safeDecode(rawKey).trim().toLowerCase();
    if (!key || pairs.has(key)) continue;
    pairs.set(key, rawValue);
  }

  return pairs;
}

function parseCandidate(candidate: string): UTMParams | null {
  const out: UTMParams = {};

  for (const [key, rawValue] of rawQueryPairs(candidate)) {
    // `hasOwn` rather than a bare lookup: the referrer is attacker-controlled,
    // and `UTM_KEY_MAP['__proto__']` resolves to `Object.prototype` — truthy,
    // so a plain lookup accepts it and writes an `[object Object]` key into the
    // payload. Inherited keys (`constructor`, `toString`) do the same.
    if (!Object.prototype.hasOwnProperty.call(UTM_KEY_MAP, key)) continue;
    const targetKey = UTM_KEY_MAP[key as keyof typeof UTM_KEY_MAP];
    if (!targetKey) continue;

    const value = cleanValue(rawValue, targetKey);
    if (!value) continue;
    out[targetKey] = value;
  }

  return Object.keys(out).length > 0 ? out : null;
}

/**
 * Campaign parameters carried by an install referrer, a deep link, or a URL.
 *
 * Retries once against a decoded copy: some ad networks hand Play a referrer
 * that is itself percent-encoded, so the first parse sees one opaque key.
 */
export function parseUtmParams(
  rawReferrer: string | null | undefined,
): UTMParams | null {
  if (!rawReferrer?.trim()) return null;

  const query = toQueryCandidate(rawReferrer);
  const direct = parseCandidate(query);
  if (direct) return direct;

  const decoded = safeDecode(query);
  return decoded === query ? null : parseCandidate(decoded);
}

/**
 * Play Store URL that will produce the given campaign as an install referrer.
 *
 * Kept next to the parser so a link we generate and a referrer we read stay
 * described in one place.
 */
export function buildPlayStoreUrl(
  packageName: string,
  campaign: Record<string, string>,
): string {
  const referrer = new URLSearchParams(campaign).toString();
  const params = new URLSearchParams({ id: packageName, referrer });
  return `https://play.google.com/store/apps/details?${params.toString()}`;
}
