export interface PushRegistration {
  /** FCM device token, or null when unavailable / permission denied. */
  fcmToken: string | null;
  granted: boolean;
}

export type NotificationData = Record<string, string | undefined>;
