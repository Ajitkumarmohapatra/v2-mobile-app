import { isWeb } from '@/config/env';
import {
  ANDROID_DEFAULT_CHANNEL,
  ANDROID_DEFAULT_CHANNEL_ID,
} from '@/lib/notifications/constants';
import type { PushRegistration } from '@/lib/notifications/types';
import { logError, logInfo } from '@/lib/observability';
import messaging from '@react-native-firebase/messaging';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export type {
  NotificationData,
  PushRegistration,
} from '@/lib/notifications/types';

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

export async function initNotifications(): Promise<PushRegistration> {
  if (isWeb) return { fcmToken: null, granted: false };

  try {
    const settings = await Notifications.requestPermissionsAsync();
    const granted =
      settings.granted ||
      settings.ios?.status === Notifications.IosAuthorizationStatus.AUTHORIZED;

    await ensureAndroidChannel();

    if (!granted) return { fcmToken: null, granted: false };

    await messaging().registerDeviceForRemoteMessages();
    const fcmToken = await messaging().getToken();
    return { fcmToken, granted: true };
  } catch (err) {
    logError('initNotifications failed', err);
    return { fcmToken: null, granted: false };
  }
}
