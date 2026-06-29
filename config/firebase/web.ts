import { SecretsService } from '@/config/services/SecretsService';
import { logWarn } from '@/lib/logging';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getApps,
  initializeApp,
  setReactNativeAsyncStorage,
} from '@react-native-firebase/app';
import { getApp as getFirebaseApp, type FirebaseApp } from 'firebase/app';
import { Platform } from 'react-native';

/**
 * Web Firebase bootstrap. Native platforms initialize from google-services
 * files; the web target needs an explicit JS SDK config (from `config/env.ts`
 * `firebaseWeb`). Returns whether a usable default app exists (always true on
 * native).
 */

let initStarted = false;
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
    setReactNativeAsyncStorage(AsyncStorage);
  }

  if (getApps().some((app) => app.name === '[DEFAULT]')) return true;

  const config = getFirebaseOptions();
  if (!config) {
    if (__DEV__) logWarn('[firebase] web config missing (firebaseWeb is null)');
    return false;
  }

  if (!initStarted) {
    initStarted = true;
    void initializeApp(config, {
      name: '[DEFAULT]',
      automaticDataCollectionEnabled: true,
    }).catch((error) => {
      initStarted = false;
      if (__DEV__) logWarn('[firebase] web initializeApp failed', error);
    });
  }

  return true;
}

export function getFirebaseWebApp(): FirebaseApp | null {
  if (Platform.OS !== 'web') return null;
  if (!ensureFirebaseWebApp()) return null;
  try {
    return getFirebaseApp();
  } catch (error) {
    if (__DEV__) logWarn('[firebase] web getApp failed', error);
    return null;
  }
}
