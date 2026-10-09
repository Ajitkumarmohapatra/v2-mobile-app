/**
 * Delivery policy for the support device record. Pure: every side effect is
 * injected, so the rules below are unit-testable without a device.
 *
 * Rules
 * - Only for a signed-in session; logout or an account switch drops any
 *   pending work for the old token, including retries.
 * - One run per token at a time; overlapping triggers (login + foreground)
 *   share it.
 * - Same snapshot for the same token inside 15 minutes is skipped. After
 *   that, it is re-sent so the backend can refresh last_seen.
 * - Network type and carrier change constantly, so they never force a resend
 *   on their own.
 * - Up to two retries on network errors / 5xx / 408 / 429. Other 4xx are not
 *   retried. A 404 means the backend endpoint is not deployed yet: syncing
 *   stops for this app process instead of failing on every foreground.
 * - Never throws. A failed sync never blocks login or navigation.
 */

export const MIN_RESEND_INTERVAL_MS = 15 * 60 * 1000;
export const RETRY_DELAYS_MS: readonly number[] = [2_000, 8_000];
const VOLATILE_KEYS = new Set(['networkType', 'carrier']);

export interface SupportDeviceSyncDeps<P extends object> {
  buildPayload: () => Promise<P | null>;
  send: (payload: P, authToken: string) => Promise<unknown>;
  getActiveAuthToken: () => string | null;
  logFailure: (error: unknown) => void;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

export interface SupportDeviceSync {
  sync: (authToken: string | null) => Promise<void>;
}

function statusOf(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const direct = (error as { status?: unknown }).status;
  if (typeof direct === 'number') return direct;
  const nested = (error as { response?: { status?: unknown } }).response
    ?.status;
  return typeof nested === 'number' ? nested : undefined;
}

function isRetryable(status: number | undefined): boolean {
  if (status === undefined) return true; // network error, timeout
  return status >= 500 || status === 408 || status === 429;
}

export function fingerprintPayload(payload: object): string {
  const entries = Object.entries(payload)
    .filter(([key]) => !VOLATILE_KEYS.has(key))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return JSON.stringify(entries);
}

export function createSupportDeviceSync<P extends object>(
  deps: SupportDeviceSyncDeps<P>,
): SupportDeviceSync {
  const now = deps.now ?? Date.now;
  const sleep =
    deps.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  let inFlight: { token: string; run: Promise<void> } | null = null;
  let lastDelivered: { token: string; fingerprint: string; at: number } | null =
    null;
  let endpointMissing = false;

  const isActive = (token: string) => deps.getActiveAuthToken() === token;

  async function deliver(
    token: string,
    payload: P,
    fingerprint: string,
  ): Promise<void> {
    for (let attemptIndex = 0; ; attemptIndex += 1) {
      if (!isActive(token)) return;
      try {
        await deps.send(payload, token);
        lastDelivered = { token, fingerprint, at: now() };
        return;
      } catch (error) {
        const status = statusOf(error);
        if (status === 404) {
          endpointMissing = true;
          deps.logFailure(error);
          return;
        }
        if (!isRetryable(status) || attemptIndex >= RETRY_DELAYS_MS.length) {
          deps.logFailure(error);
          return;
        }
        await sleep(RETRY_DELAYS_MS[attemptIndex]);
      }
    }
  }

  async function run(token: string): Promise<void> {
    const payload = await deps.buildPayload();
    if (!payload || !isActive(token)) return;

    const fingerprint = fingerprintPayload(payload);
    const deliveredRecently =
      lastDelivered?.token === token &&
      lastDelivered.fingerprint === fingerprint &&
      now() - lastDelivered.at < MIN_RESEND_INTERVAL_MS;
    if (deliveredRecently) return;

    await deliver(token, payload, fingerprint);
  }

  return {
    sync(authToken) {
      if (!authToken || endpointMissing) return Promise.resolve();
      if (inFlight?.token === authToken) return inFlight.run;

      const current: { token: string; run: Promise<void> } = {
        token: authToken,
        run: Promise.resolve(),
      };
      current.run = run(authToken)
        .catch((error: unknown) => deps.logFailure(error))
        .finally(() => {
          if (inFlight === current) inFlight = null;
        });
      inFlight = current;
      return current.run;
    },
  };
}
