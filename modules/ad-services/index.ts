import { requireOptionalNativeModule } from 'expo';

/**
 * The two ad identifiers the OS will hand an app, behind one import.
 *
 * Both are optional by nature — an OTA can land on a binary built before this
 * module existed, iOS has no GAID and Android has no AdServices token, and a
 * user can switch either off in system settings. Every function here therefore
 * resolves `null` rather than throwing, so a missing identifier degrades the
 * attribution instead of the launch.
 */

type AdServicesNativeModule = {
  getAttributionToken?: () => Promise<string | null>;
  getAdvertisingId?: () => Promise<string | null>;
  updateConversionValue?: (
    fineValue: number,
    coarseValue: string,
  ) => Promise<boolean>;
};

const AdServicesModule =
  requireOptionalNativeModule<AdServicesNativeModule>('AdServices');

/**
 * Apple Search Ads attribution token (iOS 14.3+).
 *
 * Short-lived by design — Apple's endpoint rejects a stale token — so this is
 * called at send time, never cached at boot and replayed hours later.
 */
export async function getAdServicesAttributionToken(): Promise<string | null> {
  if (!AdServicesModule?.getAttributionToken) return null;
  try {
    return (await AdServicesModule.getAttributionToken()) ?? null;
  } catch {
    return null;
  }
}

export async function updateSkanConversionValue(
  fineValue: number,
  coarseValue: string,
): Promise<boolean> {
  if (!AdServicesModule?.updateConversionValue) return false;
  return AdServicesModule.updateConversionValue(fineValue, coarseValue);
}

const ZEROED_ADVERTISING_ID = '00000000-0000-0000-0000-000000000000';

/**
 * Google Advertising ID, or `null` when the user has limited ad tracking.
 *
 * The zeroed ID is re-checked here as well as in Kotlin: some OEM builds return
 * it without setting `isLimitAdTrackingEnabled`, and sending it upstream would
 * register every such device as the same user.
 */
export async function getAndroidAdvertisingId(): Promise<string | null> {
  if (!AdServicesModule?.getAdvertisingId) return null;

  try {
    const advertisingId = (await AdServicesModule.getAdvertisingId())?.trim();
    if (!advertisingId || advertisingId === ZEROED_ADVERTISING_ID) return null;
    return advertisingId;
  } catch {
    return null;
  }
}
