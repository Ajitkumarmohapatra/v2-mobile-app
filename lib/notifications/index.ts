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

export async function requestNotificationsPermission(): Promise<PushRegistration> {
  if (isWeb) return { fcmToken: null, granted: false };
  const status = await Notifications.requestPermissionsAsync();
  const granted = isNotificationPermissionGranted(status);
  await ensureAndroidChannel();
  if (!granted) return { fcmToken: null, granted: false };
  await messaging().registerDeviceForRemoteMessages();
  return { fcmToken: await messaging().getToken(), granted: true };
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

export async function initNotifications(): Promise<PushRegistration> {
  if (isWeb) return { fcmToken: null, granted: false };

  try {
    return await requestNotificationsPermission();
  } catch (err) {
    logError('initNotifications failed', err);
    return { fcmToken: null, granted: false };
  }
}
