import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';

/**
 * Firebase JS SDK config for the web target only.
 *
 * Native platforms use `@react-native-firebase/*` initialized from
 * google-services files. The web build needs an explicit config object — pull
 * these values from the Firebase console (Web app) and inject via
 * `EXPO_PUBLIC_FIREBASE_*` env vars.
 */

const firebaseWebConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

export function getFirebaseWebApp(): FirebaseApp | null {
  if (!firebaseWebConfig.apiKey) return null;
  return getApps().length ? getApps()[0] : initializeApp(firebaseWebConfig);
}
