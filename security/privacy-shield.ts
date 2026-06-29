import * as ScreenCapture from 'expo-screen-capture';
import { getRuntimeConfig, isWeb } from '@/config/env';
import { logError } from '@/lib/logging';

/**
 * Screen-capture protection. Backed by `expo-screen-capture`.
 * `hooks/usePrivacyShield` wires this to the component lifecycle.
 */

export async function enableShield(): Promise<void> {
  if (isWeb) return;
  try {
    await ScreenCapture.preventScreenCaptureAsync();
  } catch (err) {
    logError('enableShield failed', err);
  }
}

export async function disableShield(): Promise<void> {
  if (isWeb) return;
  try {
    await ScreenCapture.allowScreenCaptureAsync();
  } catch (err) {
    logError('disableShield failed', err);
  }
}

/** Apply the shield according to the current env policy. */
export async function applyShieldPolicy(): Promise<void> {
  const { allowScreenCapture } = getRuntimeConfig();
  if (allowScreenCapture) await disableShield();
  else await enableShield();
}
