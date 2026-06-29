export const ANDROID_DEFAULT_CHANNEL_ID = 'default';

export const ANDROID_DEFAULT_CHANNEL = {
  name: 'Default',
  importance: 4, // AndroidImportance.HIGH
} as const;

/** CleverTap push channel — id must match the Expo plugin's
 * `defaultNotificationChannelId` in app.config.ts. */
export const NOTIFICATION_ANDROID_CHANNEL = {
  id: 'blinkmoney_updates',
  name: 'BlinkMoney updates',
  description: 'Account and service updates from BlinkMoney',
} as const;
