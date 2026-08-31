export const BACKEND_PAYMENT_RETURN_PATH = '/wealth/sip/payment-status';

const TRUSTED_HOSTS: readonly string[] = ['blinkmoney.in'];

const DEV_HOSTS: readonly string[] = ['localhost', '127.0.0.1'];

function isTrustedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (__DEV__ && DEV_HOSTS.includes(host)) return true;
  return TRUSTED_HOSTS.some(
    (trusted) => host === trusted || host.endsWith(`.${trusted}`),
  );
}

export function getPaymentRedirectCompletionParams(
  url: string,
): Record<string, string> | null {
  try {
    const parsed = new URL(url);

    const schemeAllowed =
      parsed.protocol === 'https:' || (__DEV__ && parsed.protocol === 'http:');
    if (!schemeAllowed) return null;

    const pathname = parsed.pathname.replace(/\/+$/, '');
    if (pathname !== BACKEND_PAYMENT_RETURN_PATH) return null;

    if (!parsed.searchParams.get('investmentOrderId')?.trim()) return null;

    if (!isTrustedHost(parsed.hostname)) return null;

    const params: Record<string, string> = {};
    parsed.searchParams.forEach((value, key) => {
      params[key] = value;
    });
    return params;
  } catch {
    return null;
  }
}
