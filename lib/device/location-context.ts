import { isWeb } from '@/config/env';
import { logWarn } from '@/lib/observability';
import * as Location from 'expo-location';

export interface GeoCoords {
  latitude: number;
  longitude: number;
}

export interface PermissionStatus {
  granted: boolean;
  canAskAgain: boolean;
}

export async function getLocationPermissionStatus(): Promise<PermissionStatus> {
  if (isWeb) return { granted: false, canAskAgain: false };
  const status = await Location.getForegroundPermissionsAsync();
  return { granted: status.granted, canAskAgain: status.canAskAgain };
}

export async function hasLocationPermission(): Promise<boolean> {
  return (await getLocationPermissionStatus()).granted;
}

export async function requestLocationPermission(): Promise<PermissionStatus> {
  if (isWeb) return { granted: false, canAskAgain: false };
  const status = await Location.requestForegroundPermissionsAsync();
  return { granted: status.granted, canAskAgain: status.canAskAgain };
}

export async function getCurrentLocation(): Promise<GeoCoords | null> {
  if (isWeb) return null;
  try {
    const { granted } = await Location.getForegroundPermissionsAsync();
    if (!granted) return null;

    const pos =
      (await Location.getLastKnownPositionAsync()) ??
      (await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      }));
    if (!pos) return null;

    return { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
  } catch (err) {
    if (__DEV__) logWarn('[location] getCurrentLocation failed', err);
    return null;
  }
}
