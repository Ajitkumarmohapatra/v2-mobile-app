import { AppRoute } from '@/lib/routes';

export function getKycRedirectCompletionParams(
  url: string,
): Record<string, string> | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }

    const pathname = parsed.pathname.replace(/\/+$/, '');
    if (pathname !== AppRoute.WealthKycVerifyWebView) {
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
