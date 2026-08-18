import { Linking, Platform } from 'react-native';
import { parseAndroidIntentUrl } from './android-intent-url';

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

export type ExternalTargetVia = 'direct' | 'intent';

export type ExternalTargetResult =
  | { kind: 'opened'; via: ExternalTargetVia }
  | { kind: 'intent_fallback'; fallbackUrl: string }
  | { kind: 'failed'; error?: unknown; via: ExternalTargetVia };

function isSecureBrowserUrl(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Hand a URL to the OS as an implicit VIEW intent.
 *
 * Deliberately not `expo-intent-launcher`: its `startActivity` keeps a single
 * process-wide pending promise that is only cleared by `onActivityResult`, so
 * one payment app that never reports a result makes every later launch throw
 * `E_ACTIVITY_ALREADY_STARTED` until the process is killed. Its `packageName`
 * is also ignored unless a `className` is given, so it never pinned the app it
 * appeared to. `Linking.openURL` has neither problem.
 */
async function openImplicitly(
  url: string,
  via: ExternalTargetVia,
): Promise<ExternalTargetResult> {
  try {
    await Linking.openURL(url);
    return { kind: 'opened', via };
  } catch (error) {
    return { kind: 'failed', error, via };
  }
}

async function openAndroidIntentUrl(
  url: string,
): Promise<ExternalTargetResult> {
  const parsed = parseAndroidIntentUrl(url);

  if (parsed) {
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
