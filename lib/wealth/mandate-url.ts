/**
 * The one place that decides whether an AutoPay authorization link is usable.
 *
 * Two rules were previously spread across the wire type, the service and the
 * screen, and they disagreed:
 *
 * 1. The response was read as `url` and nothing else, so a body that named the
 *    link anything else — or nested it under `data` — arrived as `undefined`.
 * 2. The screen then gated on a raw `startsWith('https://')`. That is
 *    case-sensitive and whitespace-sensitive, so ` https://…`, `HTTPS://…` or a
 *    plain `http://…` link all rendered "Link unavailable" while the backend log
 *    said the link had been generated and handed over. The check was reporting
 *    its own strictness as a missing link.
 *
 * Both now live here. Parsing is permissive about the shape of the wire body and
 * the spelling of the scheme; rendering stays strict — only `https` is loaded
 * into the in-app WebView, exactly as `classifyInAppNavigation` requires — but a
 * link we will not embed is opened in the system browser instead of dead-ending.
 */

/**
 * Keys core-server (and the mandate providers behind it) have used for the
 * authorization link, in the order they are trusted.
 */
const LINK_KEYS = [
  'url',
  'mandateUrl',
  'redirectUrl',
  'authUrl',
  'authorizationUrl',
  'link',
] as const;

/** Envelope keys the link has been seen nested under. */
const ENVELOPE_KEYS = ['data', 'result', 'mandate'] as const;

/** How a link may be opened. */
export type MandateLinkKind =
  /** `https` — safe to render inside our own WebView. */
  | 'in_app'
  /** Anything else we can still hand to the OS rather than losing. */
  | 'external';

export interface MandateLink {
  /** The link exactly as it will be opened — trimmed, scheme lower-cased. */
  url: string;
  kind: MandateLinkKind;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * Pull the link out of a mandate-url response body.
 *
 * Reads the documented `url` first and falls back through the aliases, then
 * through one level of envelope. Returns the raw string — validation is
 * {@link normalizeMandateLink}'s job, so a malformed link is still visible to
 * the caller that has to report it.
 */
export function pickMandateUrl(body: unknown): string | null {
  const record = asRecord(body);
  if (!record) return typeof body === 'string' ? body : null;

  for (const key of LINK_KEYS) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value;
  }

  for (const key of ENVELOPE_KEYS) {
    const nested = asRecord(record[key]);
    if (!nested) continue;
    for (const linkKey of LINK_KEYS) {
      const value = nested[linkKey];
      if (typeof value === 'string' && value.trim()) return value;
    }
  }

  return null;
}

/** Strip the whitespace and stray quoting a provider link can arrive wrapped in. */
function clean(value: string): string {
  return value.trim().replace(/^["']|["']$/g, '');
}

/**
 * Classify a link into "render it here" or "hand it to the OS".
 *
 * Null means there is genuinely nothing to open — the only case that may be
 * reported to the user as a missing link.
 */
export function normalizeMandateLink(
  value: string | null | undefined,
): MandateLink | null {
  if (!value) return null;
  const cleaned = clean(value);
  if (!cleaned) return null;

  const match = /^([a-z][a-z0-9+.-]*):\/\//i.exec(cleaned);
  if (!match) return null;

  const scheme = match[1].toLowerCase();
  // Lower-case the scheme only. Everything after it — path, query, the signed
  // token the bank matches on — is case-sensitive and must survive untouched.
  const url = `${scheme}${cleaned.slice(match[1].length)}`;

  if (scheme === 'https') return { url, kind: 'in_app' };
  // A provider that hands back plain http, or a UPI/app scheme, is not a link
  // we will embed — but it is still the user's way forward, and the OS knows
  // what to do with it. `openSystemBrowser` handles both.
  if (scheme === 'http' || scheme === 'upi' || scheme === 'intent') {
    return { url, kind: 'external' };
  }
  return null;
}

/** Convenience for callers that only have the wire body. */
export function readMandateLink(body: unknown): MandateLink | null {
  return normalizeMandateLink(pickMandateUrl(body));
}
