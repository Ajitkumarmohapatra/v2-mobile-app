import * as IntentLauncher from 'expo-intent-launcher';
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

export type ExternalTargetResult =
  | { kind: 'opened' }
  | { kind: 'intent_fallback'; fallbackUrl: string }
  | { kind: 'failed'; error?: unknown };

function isSecureBrowserUrl(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

async function openAndroidIntentUrl(
  url: string,
): Promise<ExternalTargetResult> {
  const parsed = parseAndroidIntentUrl(url);

  if (parsed) {
    try {
      await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
        category: 'android.intent.category.BROWSABLE',
        data: parsed.targetUrl,
        ...(parsed.packageName ? { packageName: parsed.packageName } : {}),
      });
      return { kind: 'opened' };
    } catch (error) {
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

      return { kind: 'failed', error };
    }
  }

  const fallbackUrl = extractBrowserFallbackFromIntent(url);
  return fallbackUrl && isSecureBrowserUrl(fallbackUrl)
    ? { kind: 'intent_fallback', fallbackUrl }
    : { kind: 'failed', error: new Error('Malformed Android intent URL.') };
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

  try {
    await Linking.openURL(url);
    return { kind: 'opened' };
  } catch (error) {
    return { kind: 'failed', error };
  }
}
