import { isWeb } from '@/config/env';
import { toError } from '@/lib/observability/errors';
import {
  getCrashlytics,
  log,
  recordError,
  setAttributes,
  setUserId,
} from '@react-native-firebase/crashlytics';

/**
 * Firebase Crashlytics wrappers (modular API). No-op on web (native only).
 */

export type CrashContext = Record<
  string,
  string | number | boolean | null | undefined
>;

function toAttributes(context?: CrashContext): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(context ?? {})) {
    if (value === null || value === undefined) continue;
    out[key] = typeof value === 'string' ? value : String(value);
  }
  return out;
}

export function logCrashBreadcrumb(message: string): void {
  if (isWeb) return;
  log(getCrashlytics(), message);
}

export function recordCrashError(error: unknown, context?: CrashContext): void {
  const normalized = toError(error);
  if (isWeb) return;
  const attrs = toAttributes(context);
  if (Object.keys(attrs).length > 0) {
    void setAttributes(getCrashlytics(), attrs).catch(() => {});
  }
  recordError(getCrashlytics(), normalized);
}

export function setCrashUserId(userId: string | null): void {
  if (isWeb) return;
  void setUserId(getCrashlytics(), userId ?? '').catch(() => {});
}
