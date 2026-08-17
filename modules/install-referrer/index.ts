import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/**
 * Play Install Referrer, as seen from JS.
 *
 * Android-only by construction: `expo-module.config.json` declares no other
 * platform, so on iOS and web the native module is simply absent and every call
 * resolves `unsupported` rather than throwing. Callers get one shape on every
 * platform and never need a `Platform.OS` branch of their own.
 */

export type InstallReferrerStatus =
  'captured' | 'empty' | 'unsupported' | 'failed';

export interface InstallReferrerResult {
  status: InstallReferrerStatus;
  /** Raw `referrer` query string Play recorded for the install. */
  installReferrer: string | null;
  referrerClickTimestampSeconds: number | null;
  installBeginTimestampSeconds: number | null;
  /**
   * Google-signed timestamps. Harder to spoof than the device-clock pair above,
   * so the backend cross-checks the install window against these.
   */
  referrerClickTimestampServerSeconds: number | null;
  installBeginTimestampServerSeconds: number | null;
  /** App version on the device when Play first stored this referrer. */
  installVersion: string | null;
  googlePlayInstantParam: boolean;
  errorMessage: string | null;
}

interface InstallReferrerNativeModule {
  getInstallReferrerAsync: () => Promise<InstallReferrerResult>;
}

const nativeModule = requireOptionalNativeModule<InstallReferrerNativeModule>(
  'BlinkInstallReferrer',
);

const unsupported = (
  errorMessage: string | null = null,
): InstallReferrerResult => ({
  status: 'unsupported',
  installReferrer: null,
  referrerClickTimestampSeconds: null,
  installBeginTimestampSeconds: null,
  referrerClickTimestampServerSeconds: null,
  installBeginTimestampServerSeconds: null,
  installVersion: null,
  googlePlayInstantParam: false,
  errorMessage,
});

/** True when this build can actually reach the Play Install Referrer service. */
export const isInstallReferrerAvailable =
  Platform.OS === 'android' && nativeModule != null;

/**
 * Read the install referrer once.
 *
 * Never rejects — a failure is a `status` the caller can decide about, because
 * this runs during app start-up where an unhandled rejection is a crash on the
 * splash screen.
 */
export async function getInstallReferrerAsync(): Promise<InstallReferrerResult> {
  if (!isInstallReferrerAvailable || !nativeModule) return unsupported();

  try {
    return await nativeModule.getInstallReferrerAsync();
  } catch (error) {
    return {
      ...unsupported(error instanceof Error ? error.message : String(error)),
      status: 'failed',
    };
  }
}
