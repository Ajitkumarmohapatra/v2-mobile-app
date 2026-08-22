import { getAppEnv } from '@/config/env';
import { AppState, Platform } from 'react-native';

/**
 * Sole owner of the App Tracking Transparency prompt.
 *
 * Apple requires ATT to be presented before any identifier that could track the
 * user is collected, and App Review must be able to reach the prompt on a fresh
 * install. This module owns that one request so every consumer — the Meta SDK,
 * device attribution — awaits a single resolved answer rather than each gating
 * the prompt behind its own preconditions.
 *
 * WHAT WENT WRONG WITHOUT IT
 *
 * v2 had no such owner: the only `requestTrackingPermissionsAsync()` call sat
 * inside `getConsentedAdvertisingId`, which runs only after a successful login.
 * That produced three separate problems — App Review could not reach the prompt
 * without credentials; there was no `waitUntilActive` guard, so a token
 * restored during a cold start could fire the request before the app was
 * active, which iOS answers with a silent `denied` that it then caches
 * permanently; and nothing cached the answer process-wide.
 */

/**
 * iOS silently returns `denied` without ever drawing the dialog when the
 * request is made before the app is active, so wait for the foreground first.
 * This is the guard whose absence causes permanently-denied installs.
 */
function waitUntilActive(): Promise<void> {
  if (AppState.currentState === 'active') return Promise.resolve();

  return new Promise((resolve) => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      subscription.remove();
      resolve();
    });
  });
}

async function resolveTrackingConsent(): Promise<boolean> {
  // Dev and uat share the production Meta app and the production ad accounts,
  // so a test device answering this prompt would feed real campaign data.
  if (getAppEnv() !== 'prod') return false;

  // Only iOS has an ATT gate. Android consent is expressed through the system
  // advertising ID itself, which `getAndroidAdvertisingId` already honours by
  // returning the zeroed ID when the user has limited ad tracking.
  if (Platform.OS !== 'ios') return Platform.OS === 'android';

  // Loaded lazily so an OTA running on an older binary without this native
  // module keeps launching instead of crashing at startup.
  const TrackingTransparency = await import('expo-tracking-transparency');

  await waitUntilActive();

  const current = await TrackingTransparency.getTrackingPermissionsAsync();
  if (current.status !== 'undetermined') return current.granted;

  const requested =
    await TrackingTransparency.requestTrackingPermissionsAsync();

  return requested.granted;
}

let consentPromise: Promise<boolean> | null = null;

/**
 * Present the ATT prompt at most once per install and cache the outcome for the
 * lifetime of the process. Safe to call from several places on launch.
 *
 * Resolves to whether tracking identifiers may be used. Failures resolve to
 * `false` so a broken permission check can never widen data collection.
 */
export function ensureTrackingConsent(): Promise<boolean> {
  if (!consentPromise) {
    consentPromise = resolveTrackingConsent().catch(() => false);
  }

  return consentPromise;
}

/** Test seam — drops the cached answer so a fresh prompt can be simulated. */
export function resetTrackingConsentForTests(): void {
  consentPromise = null;
}
