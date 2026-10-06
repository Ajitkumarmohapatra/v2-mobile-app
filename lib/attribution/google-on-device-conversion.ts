import { getAppEnv } from '@/config/env';
import { logError } from '@/lib/observability';
import {
  useDeviceMeasurementStore,
  whenDeviceMeasurementHydrated,
} from '@/store/analytics';
import { Platform } from 'react-native';

const E164_PHONE_PATTERN = /^\+[1-9]\d{7,14}$/;

let hasAttemptedThisLaunch = false;

function isOnDeviceConversionSupported(): boolean {
  if (Platform.OS !== 'ios') return false;
  if (getAppEnv() !== 'prod') return false;
  return true;
}

async function hasInitiatedOnThisInstall(): Promise<boolean> {
  await whenDeviceMeasurementHydrated();
  const { onDeviceConversionInitiatedAt } =
    useDeviceMeasurementStore.getState();
  return onDeviceConversionInitiatedAt !== null;
}

export async function initiateGoogleOnDeviceConversion(
  phone: string | null | undefined,
): Promise<void> {
  if (!isOnDeviceConversionSupported()) return;
  if (hasAttemptedThisLaunch) return;

  const phoneNumber = phone?.trim();
  if (!phoneNumber || !E164_PHONE_PATTERN.test(phoneNumber)) return;

  hasAttemptedThisLaunch = true;
  if (await hasInitiatedOnThisInstall()) return;

  try {
    const [
      { getAnalytics, initiateOnDeviceConversionMeasurementWithPhoneNumber },
      { getApps },
    ] = await Promise.all([
      import('@react-native-firebase/analytics'),
      import('@react-native-firebase/app'),
    ]);

    const isFirebaseConfigured = getApps().length > 0;
    if (!isFirebaseConfigured) {
      hasAttemptedThisLaunch = false;
      return;
    }

    await initiateOnDeviceConversionMeasurementWithPhoneNumber(
      getAnalytics(),
      phoneNumber,
    );

    useDeviceMeasurementStore.getState().markOnDeviceConversionInitiated();
  } catch (error) {
    hasAttemptedThisLaunch = false;
    logError('google on-device conversion measurement failed', error);
  }
}
