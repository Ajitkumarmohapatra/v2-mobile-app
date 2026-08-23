import { logEvent } from '@/analytics/analytics';
import { syncCleverTapPushToken } from '@/analytics/clevertap';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { isWeb } from '@/config/env';
import { installFirebaseBackgroundHandler } from '@/lib/notifications/background';
import {
  configureNotificationPresentation,
  ensureNotificationChannels,
  presentForegroundMessage,
  routeInitialNotificationResponse,
  startNotificationResponseListener,
} from '@/lib/notifications/services/expo-presentation';
import {
  getFirebaseToken,
  initFirebaseMessaging,
} from '@/lib/notifications/services/firebase-messaging';
import type { PushRegistration } from '@/lib/notifications/types';
import { logError, logWarn } from '@/lib/observability';
import * as Notifications from 'expo-notifications';

export type {
  NotificationData,
  PushRegistration,
} from '@/lib/notifications/types';

export { markNotificationRouterReady } from '@/lib/notifications/routing';

export interface NotificationPermissionStatus {
  granted: boolean;
  canAskAgain: boolean;
}

function isNotificationPermissionGranted(
  status: Notifications.NotificationPermissionsStatus,
): boolean {
  return (
    status.granted ||
    status.ios?.status === Notifications.IosAuthorizationStatus.AUTHORIZED ||
    status.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  );
}

export async function getNotificationPermissionStatus(): Promise<NotificationPermissionStatus> {
  if (isWeb) return { granted: false, canAskAgain: false };
  const status = await Notifications.getPermissionsAsync();
  return {
    granted: isNotificationPermissionGranted(status),
    canAskAgain: status.canAskAgain,
  };
}

export async function hasNotificationsPermission(): Promise<boolean> {
  return (await getNotificationPermissionStatus()).granted;
}

/* -------------------------------------------------------------------------- */
/* Token                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * FCM registration failures that are worth another attempt. `SERVICE_NOT_AVAILABLE`
 * and `TOO_MANY_REGISTRATIONS` are the transport telling us to back off — the
 * device has no route to FCM right now (no Play Services, offline, or an FCM
 * blip). Anything else (a bad `google-services.json`, a missing sender ID) will
 * fail identically forever, so retrying it just delays startup.
 */
const RETRIABLE_FCM_ERRORS = [
  'SERVICE_NOT_AVAILABLE',
  'TOO_MANY_REGISTRATIONS',
  'AUTHENTICATION_FAILED',
  'TIMEOUT',
];

const TOKEN_RETRY_DELAYS_MS = [1_000, 3_000, 8_000];

function isRetriableFcmError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return RETRIABLE_FCM_ERRORS.some((code) => message.includes(code));
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Fetch the FCM token, retrying transient transport failures.
 *
 * Returns null rather than throwing: a device with notifications allowed but no
 * token yet is a normal, recoverable state, and it must not be reported to the
 * caller as a denied permission.
 */
async function fetchFcmToken(): Promise<string | null> {
  for (let attempt = 0; attempt <= TOKEN_RETRY_DELAYS_MS.length; attempt++) {
    try {
      const token = await getFirebaseToken();
      if (token) return token;
      if (attempt >= TOKEN_RETRY_DELAYS_MS.length) return null;
      await delay(TOKEN_RETRY_DELAYS_MS[attempt]);
    } catch (err) {
      const canRetry =
        isRetriableFcmError(err) && attempt < TOKEN_RETRY_DELAYS_MS.length;
      if (!canRetry) {
        logWarn('FCM token unavailable', err);
        return null;
      }
      await delay(TOKEN_RETRY_DELAYS_MS[attempt]);
    }
  }
  return null;
}

function publishToken(token: string | null): string | null {
  if (!token) return null;
  syncCleverTapPushToken(token);
  logEvent(ANALYTICS_EVENT_NAMES.PUSH_TOKEN_REGISTERED, { token_type: 'fcm' });
  return token;
}

/* -------------------------------------------------------------------------- */
/* Wiring                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Re-export of the background handler for callers that already pay for this
 * module's imports.
 *
 * `index.js` deliberately does NOT come through here — it requires
 * `lib/notifications/background` directly, because Android runs the handler in
 * a headless context and this barrel pulls in analytics, config and the router.
 */
export function installNotificationBackgroundHandlers(): void {
  if (isWeb) return;
  installFirebaseBackgroundHandler();
}

let listenersInstalled = false;

async function installListeners(): Promise<void> {
  if (listenersInstalled) return;
  listenersInstalled = true;

  configureNotificationPresentation();
  await ensureNotificationChannels();
  startNotificationResponseListener();
  routeInitialNotificationResponse();

  await initFirebaseMessaging({
    showForegroundMessage: presentForegroundMessage,
    onToken: (token) => {
      publishToken(token);
    },
  });
}

/**
 * Start-up registration, without an ask.
 *
 * Launch is the one moment the app has earned nothing yet, so the permission
 * dialog does not belong here: it lands on someone who has not chosen to sign
 * up, and a denial at that point is permanent for the install. The signup flow
 * asks in context instead — see `requestSignupDevicePermissions` — and Profile
 * owns the ask afterwards. This only re-registers a device that already said
 * yes, so an FCM token that rotated or was lost comes back on launch.
 */
export async function initNotifications(): Promise<PushRegistration> {
  if (isWeb) return { fcmToken: null, granted: false };

  try {
    await installListeners();

    const { granted } = await getNotificationPermissionStatus();
    if (!granted) return { fcmToken: null, granted: false };

    return { fcmToken: publishToken(await fetchFcmToken()), granted: true };
  } catch (err) {
    logError('initNotifications failed', err);
    return { fcmToken: null, granted: false };
  }
}

export async function requestNotificationsPermission(): Promise<PushRegistration> {
  if (isWeb) return { fcmToken: null, granted: false };

  const status = await Notifications.requestPermissionsAsync();
  const granted = isNotificationPermissionGranted(status);
  await installListeners();
  if (!granted) return { fcmToken: null, granted: false };

  return { fcmToken: publishToken(await fetchFcmToken()), granted: true };
}
