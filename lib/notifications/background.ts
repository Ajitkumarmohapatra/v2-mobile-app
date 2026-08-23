import { logWarn } from '@/lib/observability/logging';
import {
  getMessaging,
  setBackgroundMessageHandler,
  type RemoteMessage,
} from '@react-native-firebase/messaging';
import { Platform } from 'react-native';

function isNativePushPlatform(): boolean {
  return Platform.OS === 'android' || Platform.OS === 'ios';
}

/**
 * The background/quit-state FCM handler, and nothing else.
 *
 * Kept in its own leaf module because of where it runs. Android delivers a
 * background message into a headless JS context with no UI and no React, and
 * Firebase requires the handler registered before the bundle finishes
 * evaluating — so `index.js` imports this at module scope, ahead of
 * expo-router. Everything it touches is paid for on every cold start and every
 * background wake, which is why it must not reach the analytics, router or
 * config graphs.
 */

/**
 * Whether another SDK has already put this message on screen.
 *
 * Both SDKs see every push, by different routes, and that is the fact the
 * collision handling turns on:
 *
 *  - CleverTap's `FcmMessageListenerService` holds the
 *    `com.google.firebase.MESSAGING_EVENT` slot in the merged manifest, so it
 *    receives and *renders* CleverTap pushes natively, and records the
 *    impression and the click itself.
 *  - `@react-native-firebase/messaging` does not compete for that slot — its own
 *    `MESSAGING_EVENT` service has an empty `onMessageReceived` ("noop —
 *    handled in receiver") and it takes delivery through
 *    `ReactNativeFirebaseMessagingReceiver`, a broadcast receiver on
 *    `com.google.android.c2dm.intent.RECEIVE`. So JS still sees the same
 *    message CleverTap just drew.
 *
 * Which means the JS layer must do *nothing* with a CleverTap message. Handing
 * it to `CleverTap.createNotification` or drawing it with expo-notifications
 * would put a second, duplicate notification in the tray for a campaign
 * CleverTap has already rendered and counted.
 *
 * CleverTap stamps every push it sends with `wzrk_pn`. iOS never reaches this
 * question: APNs renders the alert and CleverTap's own delegate handles the tap.
 */
export function isRenderedByCleverTap(message: RemoteMessage): boolean {
  const data = message.data;
  if (!data) return false;
  return 'wzrk_pn' in data || 'wzrk_acct_id' in data;
}

let installed = false;

export function installFirebaseBackgroundHandler(): void {
  if (installed || !isNativePushPlatform()) return;
  installed = true;

  try {
    // Intentionally empty, and it must stay that way.
    //
    // Everything that should appear in this state already has: an FCM
    // `notification` block is drawn by the OS before JS is woken, and a
    // CleverTap push is drawn by CleverTap's native service. What remains is a
    // data-only message of our own — a background sync with nothing to show.
    // Rendering here duplicates a notification the user can already see.
    //
    // The handler still has to exist: Firebase drops a message that wakes a
    // quit app if none is registered in time.
    setBackgroundMessageHandler(getMessaging(), async () => {});
  } catch (error) {
    logWarn('[notifications] background handler setup failed', error);
  }
}
