import {
  ANDROID_DEFAULT_CHANNEL,
  ANDROID_DEFAULT_CHANNEL_ID,
  NOTIFICATION_ANDROID_CHANNEL,
} from '@/lib/notifications/constants';
import {
  routeNotificationPayload,
  type NotificationPayload,
} from '@/lib/notifications/routing';
import {
  getFirebaseMessageAlert,
  getFirebaseMessagePayload,
} from '@/lib/notifications/services/firebase-messaging';
import { logWarn } from '@/lib/observability/logging';
import type { RemoteMessage } from '@react-native-firebase/messaging';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

function isNativePushPlatform(): boolean {
  return Platform.OS === 'android' || Platform.OS === 'ios';
}

let presentationConfigured = false;
let responseSubscription: ReturnType<
  typeof Notifications.addNotificationResponseReceivedListener
> | null = null;

/** Show banners for notifications that arrive while the app is open. */
export function configureNotificationPresentation(): void {
  if (presentationConfigured || !isNativePushPlatform()) return;
  presentationConfigured = true;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function ensureNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;

  try {
    await Notifications.setNotificationChannelAsync(
      ANDROID_DEFAULT_CHANNEL_ID,
      {
        name: ANDROID_DEFAULT_CHANNEL.name,
        importance: ANDROID_DEFAULT_CHANNEL.importance,
      },
    );
    await Notifications.setNotificationChannelAsync(
      NOTIFICATION_ANDROID_CHANNEL.id,
      {
        name: NOTIFICATION_ANDROID_CHANNEL.name,
        description: NOTIFICATION_ANDROID_CHANNEL.description,
        importance: Notifications.AndroidImportance.HIGH,
        enableVibrate: true,
        showBadge: true,
      },
    );
  } catch (error) {
    logWarn('[notifications] channel setup failed', error);
  }
}

export function startNotificationResponseListener(): void {
  if (responseSubscription || !isNativePushPlatform()) return;

  responseSubscription = Notifications.addNotificationResponseReceivedListener(
    (response) => {
      routeNotificationPayload(
        response.notification.request.content.data as NotificationPayload,
        'expo-notifications',
      );
    },
  );
}

export function routeInitialNotificationResponse(): void {
  if (!isNativePushPlatform()) return;

  try {
    const response = Notifications.getLastNotificationResponse();
    if (!response) return;
    routeNotificationPayload(
      response.notification.request.content.data as NotificationPayload,
      'expo-notifications',
    );
  } catch (error) {
    logWarn('[notifications] initial response lookup failed', error);
  }
}

/** Draw a foreground FCM message as a real notification. */
export async function presentForegroundMessage(
  message: RemoteMessage,
): Promise<void> {
  if (!isNativePushPlatform()) return;

  const { title, body } = getFirebaseMessageAlert(message);
  // A data-only message with no copy is a background sync, not something to
  // put on screen.
  if (!title && !body) return;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: title ?? '',
      body,
      data: getFirebaseMessagePayload(message),
      sound: 'default',
    },
    trigger:
      Platform.OS === 'android'
        ? { channelId: NOTIFICATION_ANDROID_CHANNEL.id }
        : null,
  });
}
