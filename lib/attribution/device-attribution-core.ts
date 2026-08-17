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
}

export interface DeviceAttributionDependencies {
  getAnonymousId: () => Promise<string | null | undefined>;
  getAdvertisingId: () => Promise<string | null | undefined>;
  registerDevice: (
    payload: DeviceAttributionPayload,
  ) => Promise<DeviceAttributionResponse>;
  logFailure: (error: unknown) => void;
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

      try {
        const anonymousId = await dependencies.getAnonymousId();

        // `undefined` means "the platform declined to answer" — no SDK, or the
        // user refused tracking — as opposed to `null`, an answered-but-absent
        // ID. Only the former is a reason to send nothing at all.
        if (anonymousId === undefined) return;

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
        const payload: DeviceAttributionPayload = {
          platform: context.platform,
          ...(anonId ? { anonId } : {}),
          ...(advertisingId ? { advertisingId } : {}),
          ...(appVersion ? { appVersion } : {}),
        };

        const response = await dependencies.registerDevice(payload);

        if (response.success !== true) {
          throw new Error('Device attribution registration was unsuccessful');
        }
      } catch (error) {
        logFailureSafely(dependencies, error);
      }
    },
    reset() {
      sessionKey = undefined;
    },
  };
}
