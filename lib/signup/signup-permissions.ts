import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { isWeb } from '@/config/env';
import {
  getLocationPermissionStatus,
  requestLocationPermission,
} from '@/lib/device/location-context';
import {
  getNotificationPermissionStatus,
  requestNotificationsPermission,
} from '@/lib/notifications';
import { logWarn } from '@/lib/observability';

export interface SignupDevicePermissions {
  notifications: boolean;
  location: boolean;
}

/**
 * Ask once, or not at all.
 *
 * `canAskAgain === false` means the OS will never draw the dialog again, so
 * calling `request` there resolves instantly with the old denial and only
 * muddies the analytics. Already-granted is skipped for the same reason: the
 * token is registered on launch, and re-requesting is a call with no answer to
 * collect. Profile is where a settled decision gets reopened.
 */
async function askOnce(
  read: () => Promise<{ granted: boolean; canAskAgain: boolean }>,
  request: () => Promise<{ granted: boolean }>,
  label: string,
): Promise<boolean> {
  try {
    const status = await read();
    if (status.granted || !status.canAskAgain) return status.granted;
    return (await request()).granted;
  } catch (err) {
    // A permission is never worth failing a signup over.
    logWarn(`[signup-permissions] ${label} request failed`, err);
    return false;
  }
}

/**
 * The two optional device permissions, asked at the one point in signup where
 * they read as part of the flow: the number is committed and the OTP screen is
 * the next thing to appear.
 *
 * Sequential on purpose — two native dialogs raised together is undefined on
 * iOS, and the second is the one that gets dropped. Best-effort by contract:
 * every outcome resolves, nothing throws, and the caller does not branch on the
 * result. Signup continues whatever the user taps.
 */
export async function requestSignupDevicePermissions(): Promise<SignupDevicePermissions> {
  if (isWeb) return { notifications: false, location: false };

  const notifications = await askOnce(
    getNotificationPermissionStatus,
    requestNotificationsPermission,
    'notifications',
  );
  const location = await askOnce(
    getLocationPermissionStatus,
    requestLocationPermission,
    'location',
  );

  logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_DEVICE_PERMISSIONS_REQUESTED, {
    notifications_granted: notifications,
    location_granted: location,
  });

  return { notifications, location };
}
