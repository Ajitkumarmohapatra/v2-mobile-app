import { isWeb } from '@/config/env';
import { CONFIG_KEYS, ConfigService } from '@/config/services/ConfigService';
import { SecretsService } from '@/config/services/SecretsService';
import { getHardwareDeviceName } from '@/lib/device/device-info';
import { getCurrentLocation } from '@/lib/device/location-context';
import { NOTIFICATION_ANDROID_CHANNEL } from '@/lib/notifications/constants';
import { logWarn } from '@/lib/observability/logging';
import { formatMobileE164 } from '@/lib/utils/format-mobile';
import { Platform } from 'react-native';

/**
 * CleverTap — identification + communication ONLY.
 *
 * Scope (intentionally narrow — do not widen):
 *  - Identify the user and keep the 4 messaging channels opted in
 *    (WhatsApp / SMS / Email / Push).
 *  - Push ONLY the allowed profile attributes: current location, mobile,
 *    hardware device name.
 *  - Track ONLY the allowed system events: `App Installed` (emitted natively by
 *    the SDK on first launch), `Crash Analytics`, `App Errors`.
 *
 * This module is deliberately NOT registered in the `analytics/` facade, so it
 * never receives domain events or API errors.
 */

// ── Allowed system events (the ONLY events we may send) ──────────────────────
export const CLEVERTAP_SYSTEM_EVENTS = {
  APP_INSTALLED: 'App Installed',
  CRASH_ANALYTICS: 'Crash Analytics',
  APP_ERRORS: 'App Errors',
} as const;

export type CleverTapSystemEvent =
  (typeof CLEVERTAP_SYSTEM_EVENTS)[keyof typeof CLEVERTAP_SYSTEM_EVENTS];

// Communication channels — always opted in.
const MESSAGING_FLAGS = {
  'MSG-whatsapp': true,
  'MSG-sms': true,
  'MSG-email': true,
  'MSG-push': true,
} as const;

export interface CleverTapIdentity {
  /** Stable identifier (the app user id). */
  identity: string;
  /** Raw mobile number; formatted to E.164 before sending. */
  mobile?: string | null;
}

// Lazy-loaded native SDK — never imported on web (module is native-only).
type CleverTapSdk = typeof import('clevertap-react-native');
let sdk: CleverTapSdk | null | undefined;

async function getSdk(): Promise<CleverTapSdk | null> {
  if (isWeb) return null;
  if (sdk !== undefined) return sdk;
  try {
    sdk = await import('clevertap-react-native');
  } catch {
    sdk = null;
  }
  return sdk;
}

let ready = false;
let disabled = false;
let lastIdentity: string | null = null;

function isActive(): boolean {
  if (isWeb || disabled) return false;
  const enabled = ConfigService.getBool(CONFIG_KEYS.clevertapEnabled, false);
  const accountId = SecretsService.get('clevertapAccountId');
  return enabled && Boolean(accountId);
}

export async function initCleverTap(): Promise<void> {
  if (!isActive() || ready) return;
  const CleverTap = await getSdk();
  if (!CleverTap) {
    disabled = true;
    return;
  }
  try {
    CleverTap.setDebugLevel(__DEV__ ? 1 : 0);
    CleverTap.setOptOut(false);
    if (Platform.OS === 'android') {
      CleverTap.createNotificationChannel(
        NOTIFICATION_ANDROID_CHANNEL.id,
        NOTIFICATION_ANDROID_CHANNEL.name,
        NOTIFICATION_ANDROID_CHANNEL.description,
        5,
        true,
      );
    }
    ready = true;
  } catch (err) {
    disabled = true;
    if (__DEV__) logWarn('[clevertap] init failed', err);
  }
}

/**
 * Identify the user and refresh the allowed profile attributes + channel flags.
 * Attributes pushed: Current Location (geo), Mobile (E.164), Device Name
 * (hardware Company + Model). Nothing else.
 */
export async function identifyCleverTapUser(
  user: CleverTapIdentity | null,
): Promise<void> {
  if (!isActive() || !user?.identity) return;
  if (!ready) await initCleverTap();
  const CleverTap = await getSdk();
  if (!ready || !CleverTap) return;

  try {
    const profile: Record<string, unknown> = {
      Identity: user.identity,
      'Device Name': getHardwareDeviceName(),
      ...MESSAGING_FLAGS,
    };
    const phone = formatMobileE164(user.mobile);
    if (phone) profile.Phone = phone;

    if (lastIdentity !== user.identity) {
      CleverTap.onUserLogin(profile);
      lastIdentity = user.identity;
    } else {
      CleverTap.profileSet(profile);
    }

    // Current location (best-effort; only when permission already granted).
    const coords = await getCurrentLocation();
    if (coords) CleverTap.setLocation(coords.latitude, coords.longitude);
  } catch (err) {
    if (__DEV__) logWarn('[clevertap] identify failed', err);
  }
}

/** Record one of the allowed system events. The typed union makes it
 * impossible to send a domain event through this path. */
export function trackCleverTapSystemEvent(
  event: CleverTapSystemEvent,
  props?: Record<string, string | number | boolean>,
): void {
  if (!isActive() || !ready) return;
  void getSdk().then((CleverTap) => {
    if (!CleverTap) return;
    try {
      CleverTap.recordEvent(event, props ?? {});
    } catch (err) {
      if (__DEV__) logWarn(`[clevertap] event "${event}" failed`, err);
    }
  });
}

/** Fatal crash → `Crash Analytics`. */
export function reportCrashAnalytics(error: unknown): void {
  const e = error instanceof Error ? error : new Error(String(error));
  trackCleverTapSystemEvent(CLEVERTAP_SYSTEM_EVENTS.CRASH_ANALYTICS, {
    message: e.message,
    name: e.name,
  });
}

/**
 * Internal app fault / UI crash → `App Errors`.
 * CRITICAL: never call this for API/network errors (404/500 etc.).
 */
export function reportAppError(error: unknown, context?: string): void {
  const e = error instanceof Error ? error : new Error(String(error));
  trackCleverTapSystemEvent(CLEVERTAP_SYSTEM_EVENTS.APP_ERRORS, {
    message: e.message,
    name: e.name,
    ...(context ? { context } : {}),
  });
}

/**
 * Route fatal JS crashes to `Crash Analytics` and non-fatal faults to
 * `App Errors`, preserving any existing global handler. Call once at startup.
 */
export function installCleverTapCrashHandler(): void {
  if (!isActive()) return;
  const g = global as typeof global & {
    ErrorUtils?: {
      getGlobalHandler: () => (error: unknown, isFatal?: boolean) => void;
      setGlobalHandler: (
        handler: (error: unknown, isFatal?: boolean) => void,
      ) => void;
    };
  };
  const ErrorUtils = g.ErrorUtils;
  if (!ErrorUtils) return;

  const previous = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error, isFatal) => {
    if (isFatal) reportCrashAnalytics(error);
    else reportAppError(error, 'global_handler');
    previous(error, isFatal);
  });
}
