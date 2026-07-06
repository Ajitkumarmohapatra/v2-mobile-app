import { SecretsService } from '@/config/services/SecretsService';
import { logWarn } from '@/lib/observability';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setReactNativeAsyncStorage } from '@react-native-firebase/app';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { Platform } from 'react-native';

/**
 * Web Firebase bootstrap. Native platforms initialize from google-services
 * files; the web target needs an explicit JS SDK config (from SecretsService
 * `firebaseWeb`).
 *
 * Initialization is SYNCHRONOUS (firebase-js `initializeApp` returns the app
 * immediately), so the default app exists the moment this returns `true` —
 * callers like the analytics provider can't race ahead of an async init.
 * Returns whether a usable default app exists (always true on native).
 */

let didConfigureStorage = false;

function getFirebaseOptions() {
  const config = SecretsService.get('firebaseWeb');
  if (!config) return null;
  const { vapidKey: _vapidKey, ...firebaseOptions } = config;
  return firebaseOptions;
}

export function ensureFirebaseWebApp(): boolean {
  if (Platform.OS !== 'web') return true;

  if (!didConfigureStorage) {
    didConfigureStorage = true;
    try {
      setReactNativeAsyncStorage(AsyncStorage);
    } catch {
      /* not required on web */
    }
  }

  if (getApps().length > 0) return true;

  const config = getFirebaseOptions();
  if (!config) {
    if (__DEV__) logWarn('[firebase] web config missing (firebaseWeb is null)');
    return false;
  }

  try {
    initializeApp(config);
    return true;
  } catch (error) {
    if (__DEV__) logWarn('[firebase] web initializeApp failed', error);
    return getApps().length > 0;
  }
}

export function getFirebaseWebApp(): FirebaseApp | null {
  if (Platform.OS !== 'web') return null;
  if (!ensureFirebaseWebApp()) return null;
  try {
    return getApp();
  } catch (error) {
    if (__DEV__) logWarn('[firebase] web getApp failed', error);
    return null;
  }
}
