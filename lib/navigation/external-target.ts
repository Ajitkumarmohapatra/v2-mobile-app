import { Linking, Platform } from 'react-native';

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
  const match = intentUrl.match(/[;#]S\.browser_fallback_url=([^;]+)/i);
  if (!match?.[1]) return null;

  try {
    return decodeURIComponent(match[1].trim());
  } catch {
    return null;
  }
}

export type ExternalTargetResult =
  | { kind: 'opened' }
  | { kind: 'intent_fallback'; fallbackUrl: string }
  | { kind: 'failed'; error?: unknown };

export async function openExternalTarget(
  url: string,
): Promise<ExternalTargetResult> {
  try {
    await Linking.openURL(url);
    return { kind: 'opened' };
  } catch (error) {
    const fallbackUrl =
      Platform.OS === 'android' &&
      url.trim().toLowerCase().startsWith('intent:')
        ? extractBrowserFallbackFromIntent(url)
        : null;

    if (fallbackUrl) {
      return { kind: 'intent_fallback', fallbackUrl };
    }

    return { kind: 'failed', error };
  }
}
