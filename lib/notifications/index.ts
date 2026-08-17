import { isWeb } from '@/config/env';
import {
  ANDROID_DEFAULT_CHANNEL,
  ANDROID_DEFAULT_CHANNEL_ID,
} from '@/lib/notifications/constants';
import type { PushRegistration } from '@/lib/notifications/types';
import { logError, logInfo, logWarn } from '@/lib/observability';
import messaging from '@react-native-firebase/messaging';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export type {
  NotificationData,
  PushRegistration,
} from '@/lib/notifications/types';

export interface NotificationPermissionStatus {
  granted: boolean;
  canAskAgain: boolean;
}

function isNotificationPermissionGranted(
  status: Notifications.NotificationPermissionsStatus,
): boolean {
  return (
    status.granted ||
    status.ios?.status === Notifications.IosAuthorizationStatus.AUTHORIZED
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
      await messaging().registerDeviceForRemoteMessages();
      return await messaging().getToken();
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

export async function requestNotificationsPermission(): Promise<PushRegistration> {
  if (isWeb) return { fcmToken: null, granted: false };
  const status = await Notifications.requestPermissionsAsync();
  const granted = isNotificationPermissionGranted(status);
  await ensureAndroidChannel();
  if (!granted) return { fcmToken: null, granted: false };
  // `granted` reflects the OS permission only. A failed token fetch is a
  // separate, retriable condition and must not downgrade it.
  return { fcmToken: await fetchFcmToken(), granted: true };
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export function installNotificationBackgroundHandlers(): void {
  if (isWeb) return;
  messaging().setBackgroundMessageHandler(async (remoteMessage) => {
    logInfo('FCM background message', remoteMessage.messageId);
  });
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ANDROID_DEFAULT_CHANNEL_ID, {
    name: ANDROID_DEFAULT_CHANNEL.name,
    importance: ANDROID_DEFAULT_CHANNEL.importance,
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
    await ensureAndroidChannel();
    const { granted } = await getNotificationPermissionStatus();
    if (!granted) return { fcmToken: null, granted: false };
    return { fcmToken: await fetchFcmToken(), granted: true };
  } catch (err) {
    logError('initNotifications failed', err);
    return { fcmToken: null, granted: false };
  }
}
