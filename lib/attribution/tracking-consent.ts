import type { TrackingPermissionStatus } from '@/api/types/user.types';
import { getAppEnv } from '@/config/env';
import { AppState, Platform } from 'react-native';

export interface TrackingConsentState {
  status: TrackingPermissionStatus | 'unavailable' | 'not_applicable';
  isTrackingAllowed: boolean;
}

type TrackingPermissionResponse = { status: string; granted: boolean };

type TrackingTransparencyModule = {
  getTrackingPermissionsAsync: () => Promise<TrackingPermissionResponse>;
  requestTrackingPermissionsAsync: () => Promise<TrackingPermissionResponse>;
};

const UNAVAILABLE_CONSENT: TrackingConsentState = {
  status: 'unavailable',
  isTrackingAllowed: false,
};

const ANDROID_CONSENT: TrackingConsentState = {
  status: 'not_applicable',
  isTrackingAllowed: true,
};

const UNSUPPORTED_PLATFORM_CONSENT: TrackingConsentState = {
  status: 'not_applicable',
  isTrackingAllowed: false,
};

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

function consentForStatus(
  status: TrackingPermissionStatus,
): TrackingConsentState {
  return { status, isTrackingAllowed: status === 'authorized' };
}

function toConsentState(
  permission: TrackingPermissionResponse,
): TrackingConsentState {
  switch (permission.status) {
    case 'granted':
      return consentForStatus('authorized');
    case 'denied':
      return consentForStatus('denied');
    case 'undetermined':
      return consentForStatus('not_determined');
    default:
      return consentForStatus(permission.granted ? 'authorized' : 'restricted');
  }
}

async function loadTrackingTransparency(): Promise<TrackingTransparencyModule | null> {
  try {
    return await import('expo-tracking-transparency');
  } catch {
    return null;
  }
}

function getConsentWithoutAttPrompt(): TrackingConsentState | null {
  // Dev and uat share the production Meta app and the production ad accounts,
  // so a test device answering this prompt would feed real campaign data.
  if (getAppEnv() !== 'prod') return UNAVAILABLE_CONSENT;

  // Only iOS has an ATT gate. Android consent is expressed through the system
  // advertising ID itself, which `getAndroidAdvertisingId` already honours by
  // returning the zeroed ID when the user has limited ad tracking.
  if (Platform.OS === 'android') return ANDROID_CONSENT;
  if (Platform.OS !== 'ios') return UNSUPPORTED_PLATFORM_CONSENT;

  return null;
}

async function requestConsentIfUndetermined(): Promise<TrackingConsentState> {
  const consentWithoutPrompt = getConsentWithoutAttPrompt();
  if (consentWithoutPrompt) return consentWithoutPrompt;

  const trackingTransparency = await loadTrackingTransparency();
  if (!trackingTransparency) return UNAVAILABLE_CONSENT;

  await waitUntilActive();

  const currentPermission =
    await trackingTransparency.getTrackingPermissionsAsync();
  if (currentPermission.status !== 'undetermined') {
    return toConsentState(currentPermission);
  }

  const requestedPermission =
    await trackingTransparency.requestTrackingPermissionsAsync();
  return toConsentState(requestedPermission);
}

async function readConsentWithoutPrompting(): Promise<TrackingConsentState> {
  const consentWithoutPrompt = getConsentWithoutAttPrompt();
  if (consentWithoutPrompt) return consentWithoutPrompt;

  const trackingTransparency = await loadTrackingTransparency();
  if (!trackingTransparency) return UNAVAILABLE_CONSENT;

  const currentPermission =
    await trackingTransparency.getTrackingPermissionsAsync();
  return toConsentState(currentPermission);
}

let startupConsentRequest: Promise<void> | null = null;
let latestConsent: TrackingConsentState = UNAVAILABLE_CONSENT;

function requestConsentAtStartup(): Promise<void> {
  if (!startupConsentRequest) {
    startupConsentRequest = requestConsentIfUndetermined()
      .catch(() => UNAVAILABLE_CONSENT)
      .then((consent) => {
        latestConsent = consent;
      });
  }

  return startupConsentRequest;
}

export async function getTrackingConsent(): Promise<TrackingConsentState> {
  await requestConsentAtStartup();
  return latestConsent;
}

export async function ensureTrackingConsent(): Promise<boolean> {
  const consent = await getTrackingConsent();
  return consent.isTrackingAllowed;
}

export async function refreshTrackingConsent(): Promise<TrackingConsentState> {
  await requestConsentAtStartup();
  latestConsent = await readConsentWithoutPrompting().catch(
    () => UNAVAILABLE_CONSENT,
  );
  return latestConsent;
}

export function resetTrackingConsentForTests(): void {
  startupConsentRequest = null;
  latestConsent = UNAVAILABLE_CONSENT;
}
