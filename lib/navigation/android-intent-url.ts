export interface ParsedAndroidIntentUrl {
  targetUrl: string;
  packageName: string | null;
  fallbackUrl: string | null;
}

const SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*$/i;
const PACKAGE_PATTERN = /^[a-z0-9_]+(?:\.[a-z0-9_]+)+$/i;

function decodeIntentValue(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return decodeURIComponent(value.trim());
  } catch {
    return null;
  }
}

/**
 * Extract the VIEW target represented by Android's `intent://...#Intent`
 * syntax. The launcher consumes the target data and optional package
 * explicitly instead of treating the whole intent representation as a URI.
 */
export function parseAndroidIntentUrl(
  intentUrl: string,
): ParsedAndroidIntentUrl | null {
  const value = intentUrl.trim();
  if (!value.toLowerCase().startsWith('intent:')) return null;

  const markerIndex = value.search(/#Intent;/i);
  if (markerIndex < 0) return null;

  const base = value.slice('intent:'.length, markerIndex);
  const fragment = value.slice(markerIndex + '#Intent;'.length);
  const fields = new Map<string, string>();
  for (const token of fragment.split(';')) {
    const equals = token.indexOf('=');
    if (equals <= 0) continue;
    fields.set(token.slice(0, equals), token.slice(equals + 1));
  }

  const scheme = fields.get('scheme')?.trim().toLowerCase();
  if (!scheme || !SCHEME_PATTERN.test(scheme)) return null;

  const embeddedScheme = base.match(/^([a-z][a-z0-9+.-]*):/i)?.[1];
  const targetUrl = embeddedScheme ? base : `${scheme}:${base}`;
  try {
    if (new URL(targetUrl).protocol !== `${scheme}:`) return null;
  } catch {
    return null;
  }

  const rawPackage = fields.get('package')?.trim() ?? '';
  const packageName = PACKAGE_PATTERN.test(rawPackage) ? rawPackage : null;
  const fallbackUrl = decodeIntentValue(fields.get('S.browser_fallback_url'));

  return { targetUrl, packageName, fallbackUrl };
}
