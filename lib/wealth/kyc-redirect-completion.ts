import { AppRoute } from '@/lib/routes';

/**
 * Where core-server sends the browser once the whole KYC journey is finished.
 *
 * `wealth.config.ts` builds it as `${FRONTEND_DOMAIN}/wealth/kyc/status`, and
 * its e-sign callback 302s there after marking the KYC submitted. It is not an
 * app route — it is the server's contract, and the only completion signal the
 * provider journey ever emits. Matching anything else leaves the WebView with
 * no way to know it is done, so the flow behind it has to guess from a poll.
 */
const BACKEND_KYC_RETURN_PATH = '/wealth/kyc/status';

const COMPLETION_PATHS: readonly string[] = [
  BACKEND_KYC_RETURN_PATH,
  AppRoute.WealthKycVerifyWebView,
];

export function getKycRedirectCompletionParams(
  url: string,
): Record<string, string> | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }

    const pathname = parsed.pathname.replace(/\/+$/, '');
    if (!COMPLETION_PATHS.includes(pathname)) {
      return null;
    }

    const params: Record<string, string> = {};
    parsed.searchParams.forEach((value, key) => {
      params[key] = value;
    });
    return params;
  } catch {
    return null;
  }
}
