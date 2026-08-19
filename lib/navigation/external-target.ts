import { Linking, Platform } from 'react-native';
import {
  parseAndroidIntentUrl,
  type ParsedAndroidIntentUrl,
} from './android-intent-url';

const IN_APP_WEB_SCHEMES = new Set([
  'http',
  'https',
  'about',
  'data',
  'javascript',
]);

function getUrlScheme(url: string): string | null {
  const match = url.trim().match(/^([a-z][a-z0-9+.-]*):/i);
  return match?.[1]?.toLowerCase() ?? null;
}

export function isBrowserUrl(url: string): boolean {
  const scheme = getUrlScheme(url);
  return scheme === 'http' || scheme === 'https';
}

export function shouldOpenExternally(url: string): boolean {
  const scheme = getUrlScheme(url);
  return Boolean(scheme && !IN_APP_WEB_SCHEMES.has(scheme));
}

export function extractBrowserFallbackFromIntent(
  intentUrl: string,
): string | null {
  const parsed = parseAndroidIntentUrl(intentUrl);
  if (parsed?.fallbackUrl) return parsed.fallbackUrl;

  const match = intentUrl.match(/[;#]S\.browser_fallback_url=([^;]+)/i);
  if (!match?.[1]) return null;

  try {
    return decodeURIComponent(match[1].trim());
  } catch {
    return null;
  }
}

export type ExternalTargetVia = 'direct' | 'intent' | 'intent_package';

export type ExternalTargetResult =
  | { kind: 'opened'; via: ExternalTargetVia; scheme: string }
  | { kind: 'intent_fallback'; fallbackUrl: string }
  | { kind: 'failed'; error?: unknown; via: ExternalTargetVia; scheme: string };

function isSecureBrowserUrl(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

const UPI_PACKAGE_TARGETS: Record<string, string> = {
  'com.google.android.apps.nbu.paisa.user': 'tez://upi/pay',
  'com.phonepe.app': 'phonepe://pay',
  'com.phonepe.app.preprod': 'phonepe://pay',
  'net.one97.paytm': 'paytmmp://pay',
};

function upiEndpoint(target: URL): string {
  const raw = target.host || target.pathname;
  return raw.replace(/^\/+/, '').replace(/\/+$/, '').toLowerCase();
}

export function upiPackageTarget(
  parsed: ParsedAndroidIntentUrl,
): string | null {
  if (!parsed.packageName) return null;

  const appUrl = UPI_PACKAGE_TARGETS[parsed.packageName.trim().toLowerCase()];
  if (!appUrl) return null;

  try {
    const target = new URL(parsed.targetUrl);
    if (target.protocol !== 'upi:') return null;
    if (upiEndpoint(target) !== 'pay') return null;
    return target.search ? `${appUrl}${target.search}` : null;
  } catch {
    return null;
  }
}

async function openImplicitly(
  url: string,
  via: ExternalTargetVia,
): Promise<ExternalTargetResult> {
  const scheme = getUrlScheme(url) ?? '';
  try {
    await Linking.openURL(url);
    return { kind: 'opened', via, scheme };
  } catch (error) {
    return { kind: 'failed', error, via, scheme };
  }
}

async function openAndroidIntentUrl(
  url: string,
): Promise<ExternalTargetResult> {
  const parsed = parseAndroidIntentUrl(url);

  if (parsed) {
    const pinned = upiPackageTarget(parsed);
    if (pinned) {
      const pinnedResult = await openImplicitly(pinned, 'intent_package');
      if (pinnedResult.kind === 'opened') return pinnedResult;
    }

    // The target carries its own scheme (`upi:`, `phonepe:`, …); Android picks
    // the handler, showing its chooser when more than one app qualifies.
    const implicit = await openImplicitly(parsed.targetUrl, 'intent');
    if (implicit.kind === 'opened') return implicit;

    if (parsed.fallbackUrl) {
      if (isSecureBrowserUrl(parsed.fallbackUrl)) {
        return {
          kind: 'intent_fallback',
          fallbackUrl: parsed.fallbackUrl,
        };
      }

      // Store/custom-scheme fallbacks also belong to the OS, not the WebView.
      if (
        shouldOpenExternally(parsed.fallbackUrl) &&
        !parsed.fallbackUrl.trim().toLowerCase().startsWith('intent:')
      ) {
        return openExternalTarget(parsed.fallbackUrl);
      }
    }

    return implicit;
  }

  const fallbackUrl = extractBrowserFallbackFromIntent(url);
  return fallbackUrl && isSecureBrowserUrl(fallbackUrl)
    ? { kind: 'intent_fallback', fallbackUrl }
    : {
        kind: 'failed',
        error: new Error('Malformed Android intent URL.'),
        via: 'intent',
        scheme: 'intent',
      };
}

export async function openExternalTarget(
  url: string,
): Promise<ExternalTargetResult> {
  if (
    Platform.OS === 'android' &&
    url.trim().toLowerCase().startsWith('intent:')
  ) {
    return openAndroidIntentUrl(url);
  }

  return openImplicitly(url, 'direct');
}
