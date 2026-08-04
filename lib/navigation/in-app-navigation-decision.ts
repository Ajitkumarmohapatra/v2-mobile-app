export type InAppNavigationAction = 'web' | 'complete' | 'external' | 'block';

export type InAppNavigationDecision =
  | { action: 'web'; url: string }
  | { action: 'complete'; params: Record<string, string> }
  | { action: 'external'; url: string }
  | { action: 'block' };

export interface InAppNavigationDecisionOptions {
  returnScheme: string;
  returnParamKeys: readonly string[];
  isHttpsCallback?: (url: URL) => boolean;
  getCompletionParams?: (url: string) => Record<string, string> | null;
}

/** Schemes that belong to the embedded document, never another installed app. */
const BLOCKED_WEBVIEW_SCHEMES = new Set([
  'about:',
  'blob:',
  'data:',
  'file:',
  'javascript:',
]);

function searchParams(url: URL): Record<string, string> {
  const params: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    params[key] = value;
  });
  return params;
}

/**
 * Single source of truth for every URL requested by an in-app provider page.
 *
 * Callback recognition is exact and happens before generic external-scheme
 * handling. Every other real custom scheme is handed to the OS so a provider
 * can add another compatible UPI app without requiring an app release.
 */
export function classifyInAppNavigation(
  rawUrl: string,
  options: InAppNavigationDecisionOptions,
): InAppNavigationDecision {
  const value = rawUrl.trim();

  try {
    const url = new URL(value);
    const returnProtocol = `${options.returnScheme.trim().toLowerCase()}:`;

    if (url.protocol.toLowerCase() === returnProtocol) {
      return { action: 'complete', params: searchParams(url) };
    }

    const completionParams = options.getCompletionParams?.(value);
    if (completionParams) {
      return { action: 'complete', params: completionParams };
    }

    if (url.protocol === 'https:') {
      return options.isHttpsCallback?.(url)
        ? { action: 'complete', params: searchParams(url) }
        : { action: 'web', url: value };
    }

    // Provider journeys carry financial/identity data and must not downgrade.
    if (url.protocol === 'http:') return { action: 'block' };
    if (BLOCKED_WEBVIEW_SCHEMES.has(url.protocol)) return { action: 'block' };

    return { action: 'external', url: value };
  } catch {
    return { action: 'block' };
  }
}
