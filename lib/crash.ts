import crashlytics from '@react-native-firebase/crashlytics';
import { isWeb } from '@/config/env';
import { toError } from '@/lib/errors';

/**
 * Firebase Crashlytics wrappers. No-op on web (Crashlytics is native only).
 */

export function setCrashUserId(userId: string | null): void {
  if (isWeb) return;
  void crashlytics().setUserId(userId ?? '');
}

export function logCrashBreadcrumb(message: string): void {
  if (isWeb) return;
  crashlytics().log(message);
}

export function recordCrashError(error: unknown, context?: string): void {
  if (isWeb) return;
  if (context) crashlytics().log(context);
  crashlytics().recordError(toError(error));
}
