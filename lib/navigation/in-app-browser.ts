import { AppRoute } from '@/lib/routes';

import {
  classifyInAppNavigation,
  type InAppNavigationAction,
  type InAppNavigationDecision,
} from './in-app-navigation-decision';

export type { InAppNavigationAction, InAppNavigationDecision };

/**
 * How the in-app browser should treat a navigation request.
 *
 * `web`      — render it in the WebView (https only).
 * `complete` — our own scheme; the journey is done, close and hand back.
 * `external` — a non-web scheme (UPI, tel, mailto); the OS must handle it.
 * `block`    — anything else, including plain http.
 */
/** Our own deep-link scheme, used by providers to signal completion. */
const APP_SCHEME = 'blinkmoney:';

/** Our own web domain. Providers redirect back to a path under it. */
const APP_HOST_SUFFIX = 'blinkmoney.in';

/**
 * Paths a provider redirects to when a journey finishes.
 *
 * These are real routes in the app, so they resolve if a browser lands on
 * them — but inside the in-app browser we never want to *render* them. The
 * WebView closes instead and the flow behind it reads the outcome from its
 * own status poll. Add a path here whenever a provider gains a return URL.
 */
const CALLBACK_PATHS = new Set<string>([
  AppRoute.SipBankAccountMandateVerify,
  AppRoute.SipBankAccountMandateCallback,
  AppRoute.WealthKycVerifyWebView,
]);

function isAppCallback(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  const onOurDomain =
    host === APP_HOST_SUFFIX || host.endsWith(`.${APP_HOST_SUFFIX}`);
  if (!onOurDomain) return false;
  // Tolerate a trailing slash so `/path` and `/path/` both match.
  return CALLBACK_PATHS.has(url.pathname.replace(/\/+$/, '') || '/');
}

export interface GetInAppNavigationDecisionOptions {
  returnScheme: string;
  returnParamKeys: readonly string[];
  getCompletionParams?: (url: string) => Record<string, string> | null;
}

export function getInAppNavigationDecision(
  rawUrl: string,
  options: GetInAppNavigationDecisionOptions,
): InAppNavigationDecision {
  return classifyInAppNavigation(rawUrl, {
    ...options,
    isHttpsCallback: isAppCallback,
  });
}

export function getInAppNavigationAction(
  rawUrl: string,
): InAppNavigationAction {
  return getInAppNavigationDecision(rawUrl, {
    returnScheme: APP_SCHEME.slice(0, -1),
    returnParamKeys: [],
  }).action;
}
