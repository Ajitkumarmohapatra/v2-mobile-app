import type {
  DeviceAttributionPayload,
  DeviceAttributionPlatform,
  DeviceAttributionResponse,
} from '@/api/types/user.types';

/**
 * The decision half of device attribution, with every platform API injected.
 *
 * Split from `device-attribution.ts` so the rules — report once per session,
 * never let a missing advertising ID cost the anonymous ID, never reject —
 * are readable and testable without a native module in the room.
 */

export interface DeviceAttributionContext {
  platform: DeviceAttributionPlatform;
  appVersion?: string;
  /**
   * Handset descriptors for Meta's `extinfo`. Optional throughout: a failure
   * to read any one of them must never cost the anonymous-ID registration,
   * which is the whole point of this call.
   */
  buildVersion?: string;
  osVersion?: string;
  deviceModel?: string;
  locale?: string;
  timezone?: string;
  screenWidth?: number;
  screenHeight?: number;
  screenDensity?: number;
}

export interface DeviceAttributionDependencies {
  getAnonymousId: () => Promise<string | null | undefined>;
  getAdvertisingId: () => Promise<string | null | undefined>;
  registerDevice: (
    payload: DeviceAttributionPayload,
  ) => Promise<DeviceAttributionResponse>;
  /** Dev visibility on the ID that is about to be registered, as in v1. */
  logAnonymousId: (anonId: string) => void;
  logSuccess: (response: DeviceAttributionResponse) => void;
  logFailure: (error: unknown) => void;
  /** Backoff between attempts. Defaults to 3s / 15s / 60s. */
  retryDelaysMs?: readonly number[];
  /** Test seam for the backoff timer. */
  wait?: (ms: number) => Promise<void>;
}

export interface DeviceAttributionReporter {
  report: (
    authToken: string,
    context: DeviceAttributionContext,
  ) => Promise<void>;
  reset: () => void;
}

function trimmedValue(value: string | null | undefined): string | undefined {
  return value?.trim() || undefined;
}

function logFailureSafely(
  dependencies: DeviceAttributionDependencies,
  error: unknown,
): void {
  try {
    dependencies.logFailure(error);
  } catch {
    // Logging must not reject the fire-and-forget reporter.
  }
}

const DEFAULT_RETRY_DELAYS_MS: readonly number[] = [3_000, 15_000, 60_000];

function defaultWait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type AttemptOutcome = 'sent' | 'unavailable' | 'failed';

async function attemptReport(
  dependencies: DeviceAttributionDependencies,
  context: DeviceAttributionContext,
): Promise<AttemptOutcome> {
  try {
    const anonymousId = await dependencies.getAnonymousId();

    // `undefined` means "the platform declined to answer" — no SDK, or the
    // user refused tracking — as opposed to `null`, an answered-but-absent
    // ID. Only the former is a reason to send nothing at all.
    if (anonymousId === undefined) return 'unavailable';

    const anonId = trimmedValue(anonymousId);
    let advertisingId: string | undefined;

    try {
      advertisingId = trimmedValue(await dependencies.getAdvertisingId());
    } catch (error) {
      // Advertising identifiers are optional. A denied or broken native
      // call must not cost the anonymous-ID registration too.
      logFailureSafely(dependencies, error);
    }

    const appVersion = trimmedValue(context.appVersion);
    const buildVersion = trimmedValue(context.buildVersion);
    const osVersion = trimmedValue(context.osVersion);
    const deviceModel = trimmedValue(context.deviceModel);
    const locale = trimmedValue(context.locale);
    const timezone = trimmedValue(context.timezone);
    const payload: DeviceAttributionPayload = {
      platform: context.platform,
      ...(anonId ? { anonId } : {}),
      ...(advertisingId ? { advertisingId } : {}),
      ...(appVersion ? { appVersion } : {}),
      ...(buildVersion ? { buildVersion } : {}),
      ...(osVersion ? { osVersion } : {}),
      ...(deviceModel ? { deviceModel } : {}),
      ...(locale ? { locale } : {}),
      ...(timezone ? { timezone } : {}),
      ...(context.screenWidth ? { screenWidth: context.screenWidth } : {}),
      ...(context.screenHeight ? { screenHeight: context.screenHeight } : {}),
      ...(context.screenDensity
        ? { screenDensity: context.screenDensity }
        : {}),
    };

    if (anonId) dependencies.logAnonymousId(anonId);

    const response = await dependencies.registerDevice(payload);

    if (response.success !== true) {
      throw new Error('Device attribution registration was unsuccessful');
    }

    dependencies.logSuccess(response);

    return 'sent';
  } catch (error) {
    logFailureSafely(dependencies, error);
    return 'failed';
  }
}

export function createDeviceAttributionReporter(
  dependencies: DeviceAttributionDependencies,
): DeviceAttributionReporter {
  let sessionKey: string | undefined;

  return {
    async report(authToken, context) {
      // One report per token. Re-registering the same identifiers on every
      // render of an auth-dependent tree is pure write amplification.
      if (sessionKey === authToken) return;
      sessionKey = authToken;

      const delays = dependencies.retryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS;
      const wait = dependencies.wait ?? defaultWait;

      for (let attempt = 0; ; attempt++) {
        const outcome = await attemptReport(dependencies, context);
        if (outcome === 'sent') return;

        // Nothing to send, or out of attempts. Release the guard either way:
        // holding it would make a failed session permanent, and this token's
        // user would never register a device row at all.
        if (outcome === 'unavailable' || attempt >= delays.length) {
          if (sessionKey === authToken) sessionKey = undefined;
          return;
        }

        await wait(delays[attempt]);

        // Signed out, or a different session took over while we waited. That
        // token owns the reporter now — retrying would write the previous
        // user's identifiers against it.
        if (sessionKey !== authToken) return;
      }
    },
    reset() {
      sessionKey = undefined;
    },
  };
}
