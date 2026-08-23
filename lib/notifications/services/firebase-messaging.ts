import { isRenderedByCleverTap } from '@/lib/notifications/background';
import type { NotificationPayload } from '@/lib/notifications/routing';
import { routeNotificationPayload } from '@/lib/notifications/routing';
import { logDebug, logWarn } from '@/lib/observability/logging';
import {
  getInitialNotification,
  getMessaging,
  getToken,
  isDeviceRegisteredForRemoteMessages,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
  registerDeviceForRemoteMessages,
  type RemoteMessage,
} from '@react-native-firebase/messaging';
import { Platform } from 'react-native';

function isNativePushPlatform(): boolean {
  return Platform.OS === 'android' || Platform.OS === 'ios';
}

/* -------------------------------------------------------------------------- */
/* Payload                                                                    */
/* -------------------------------------------------------------------------- */

/** Flatten a `RemoteMessage` into the plain payload the router understands. */
export function getFirebaseMessagePayload(
  message: RemoteMessage,
): NotificationPayload {
  const payload: NotificationPayload = { ...(message.data ?? {}) };
  if (message.messageId) payload.fcmMessageId = message.messageId;
  if (message.from) payload.fcmFrom = message.from;
  return payload;
}

function dataString(
  data: RemoteMessage['data'] | null | undefined,
  key: string,
): string | undefined {
  const value = data?.[key];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

/** Title/body, whether the sender used the `notification` block or `data`. */
export function getFirebaseMessageAlert(message: RemoteMessage): {
  title?: string;
  body?: string;
} {
  return {
    title: message.notification?.title ?? dataString(message.data, 'title'),
    body: message.notification?.body ?? dataString(message.data, 'body'),
  };
}

/* -------------------------------------------------------------------------- */
/* Token                                                                      */
/* -------------------------------------------------------------------------- */

let lastKnownToken: string | null = null;

async function ensureDeviceRegistration(): Promise<void> {
  const messaging = getMessaging();
  if (!isDeviceRegisteredForRemoteMessages(messaging)) {
    await registerDeviceForRemoteMessages(messaging);
  }
}

export async function getFirebaseToken(): Promise<string | null> {
  if (!isNativePushPlatform()) return null;

  try {
    await ensureDeviceRegistration();
    lastKnownToken = (await getToken(getMessaging())) || null;
    return lastKnownToken;
  } catch (error) {
    logWarn('[notifications] FCM token fetch failed', error);
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/* Foreground + tap listeners                                                 */
/* -------------------------------------------------------------------------- */

export interface FirebaseMessagingHandlers {
  /** Render a message that arrived while the app was in the foreground. */
  showForegroundMessage: (message: RemoteMessage) => Promise<void>;
  /** A new or rotated FCM token. */
  onToken: (token: string) => void;
}

let foregroundUnsubscribe: (() => void) | null = null;
let openedUnsubscribe: (() => void) | null = null;
let tokenRefreshUnsubscribe: (() => void) | null = null;
let initialNotificationChecked = false;

/**
 * Deliver the notification that launched the app from a terminated state.
 *
 * Runs once per process. The router is usually not mounted yet at this point —
 * `routeNotificationPayload` parks the target and the root layout replays it.
 */
async function routeInitialNotification(): Promise<void> {
  if (initialNotificationChecked) return;
  initialNotificationChecked = true;

  try {
    const initial = await getInitialNotification(getMessaging());
    if (!initial) return;
    logDebug('[notifications] launched from FCM notification');
    routeNotificationPayload(
      getFirebaseMessagePayload(initial),
      'firebase-initial',
    );
  } catch (error) {
    logWarn('[notifications] initial notification lookup failed', error);
  }
}

export async function initFirebaseMessaging(
  handlers: FirebaseMessagingHandlers,
): Promise<void> {
  if (!isNativePushPlatform()) return;

  const messaging = getMessaging();

  foregroundUnsubscribe ??= onMessage(messaging, (message) => {
    // CleverTap's native service already drew this one; drawing it again
    // would duplicate it in the tray. Anything else is ours to show.
    if (isRenderedByCleverTap(message)) return;
    void handlers.showForegroundMessage(message).catch((error) => {
      logWarn('[notifications] foreground display failed', error);
    });
  });

  openedUnsubscribe ??= onNotificationOpenedApp(messaging, (message) => {
    routeNotificationPayload(
      getFirebaseMessagePayload(message),
      'firebase-messaging',
    );
  });

  tokenRefreshUnsubscribe ??= onTokenRefresh(messaging, (token) => {
    lastKnownToken = token || null;
    if (token) handlers.onToken(token);
  });

  await routeInitialNotification();
}
