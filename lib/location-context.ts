import { isWeb } from '@/config/env';
import { logWarn } from '@/lib/logging';
import * as Location from 'expo-location';

/**
 * Best-effort current geographic location for the CleverTap profile.
 *
 * Only reads when foreground location permission is ALREADY granted — it never
 * prompts here. Request permission from a screen/flow when appropriate; this
 * helper just returns the latest fix or null.
 */

export interface GeoCoords {
  latitude: number;
  longitude: number;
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
