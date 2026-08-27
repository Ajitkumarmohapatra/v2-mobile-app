import { isWeb } from '@/config/env';
// Imported from the module, not the `@/lib/observability` barrel: the barrel
// pulls in `api-error`, which imports the analytics facade — and the facade
// imports this file for its base params. Direct import keeps that out of a
// require cycle.
import { logWarn } from '@/lib/observability/logging';
import * as Location from 'expo-location';

export interface GeoCoords {
  latitude: number;
  longitude: number;
}

export interface PermissionStatus {
  granted: boolean;
  canAskAgain: boolean;
}

/**
 * Cached position, refreshed on permission grant and at launch, read
 * synchronously by the analytics facade.
 *
 * The cache exists because the alternative is a GPS read on the event path:
 * `getCurrentPositionAsync` can take seconds, and no event may wait on it. What
 * every event carries is therefore the last position the app already had, not a
 * fresh fix.
 */
export interface UserLocationContext {
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  capturedAt: string;
}

/** How stale a cached OS position may be before a fresh fix is requested. */
const LAST_KNOWN_MAX_AGE_MS = 5 * 60 * 1000;

let currentLocationContext: UserLocationContext | null = null;
let refreshPromise: Promise<UserLocationContext | null> | null = null;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** ~10cm of precision; more digits are noise the GPS chip cannot back up. */
function roundCoordinate(value: number): number {
  return Number(value.toFixed(6));
}

function roundAccuracy(value: number | null | undefined): number | null {
  return isFiniteNumber(value) ? Math.max(0, Math.round(value)) : null;
}

function toLocationContext(
  position: Pick<Location.LocationObject, 'coords' | 'timestamp'>,
): UserLocationContext | null {
  const { latitude, longitude, accuracy } = position.coords;
  if (!isFiniteNumber(latitude) || !isFiniteNumber(longitude)) return null;

  return {
    latitude: roundCoordinate(latitude),
    longitude: roundCoordinate(longitude),
    accuracyMeters: roundAccuracy(accuracy),
    capturedAt: new Date(
      isFiniteNumber(position.timestamp) ? position.timestamp : Date.now(),
    ).toISOString(),
  };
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
  // Warm the cache the moment permission lands, so the first event after the
  // dialog already carries a position instead of waiting for the next launch.
  if (status.granted) void refreshLocationContext();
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

    const context = toLocationContext(pos);
    if (context) currentLocationContext = context;

    return { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
  } catch (err) {
    if (__DEV__) logWarn('[location] getCurrentLocation failed', err);
    return null;
  }
}

/** Last known position, or `null` when the app has never had one. */
export function getCurrentLocationContext(): UserLocationContext | null {
  return currentLocationContext;
}

/**
 * Read a position and cache it. Concurrent callers share one read — this runs
 * at launch and again on every permission grant, and two GPS fixes in flight
 * at once is wasted battery.
 */
export async function refreshLocationContext(): Promise<UserLocationContext | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      if (isWeb) return currentLocationContext;
      if (!(await Location.hasServicesEnabledAsync()))
        return currentLocationContext;

      const lastKnown = await Location.getLastKnownPositionAsync({
        maxAge: LAST_KNOWN_MAX_AGE_MS,
      }).catch(() => null);
      const position =
        lastKnown ??
        (await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }).catch(() => null));

      const next = position ? toLocationContext(position) : null;
      if (next) currentLocationContext = next;

      return next ?? currentLocationContext;
    } catch (err) {
      if (__DEV__) logWarn('[location] refreshLocationContext failed', err);
      return currentLocationContext;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Populate the cache at launch, but only where permission is already granted —
 * this must never be the thing that raises a permission dialog. Signup and
 * profile own the asking.
 */
export async function initLocationContext(): Promise<UserLocationContext | null> {
  if (!(await hasLocationPermission().catch(() => false))) {
    return currentLocationContext;
  }
  return refreshLocationContext();
}

/**
 * Location as analytics params, attached to every event by the facade.
 *
 * Empty when the app has no position — an absent key is correct here, and an
 * explicit "unknown" would only add a dimension nothing can group by.
 */
export function getLocationAnalyticsParams(
  location: UserLocationContext | null = currentLocationContext,
): Record<string, string | number> {
  if (!location) return {};

  return {
    location_latitude: location.latitude,
    location_longitude: location.longitude,
    ...(location.accuracyMeters !== null
      ? { location_accuracy_m: location.accuracyMeters }
      : {}),
    location_captured_at: location.capturedAt,
  };
}

export function getLocationHeaders(
  location: UserLocationContext | null = currentLocationContext,
): Record<string, string> {
  if (!location) return {};

  return {
    'x-location-latitude': String(location.latitude),
    'x-location-longitude': String(location.longitude),
    ...(location.accuracyMeters !== null
      ? { 'x-location-accuracy-meters': String(location.accuracyMeters) }
      : {}),
    'x-location-captured-at': location.capturedAt,
  };
}
