import { getSkanConversionValueApi } from '@/api/services/users.service';
import type { SkanConversionValueResponse } from '@/api/types/user.types';
import { getAppEnv } from '@/config/env';
import { logError } from '@/lib/observability';
import { updateSkanConversionValue } from '@/modules/ad-services';
import {
  useDeviceMeasurementStore,
  whenDeviceMeasurementHydrated,
} from '@/store/analytics';
import { Platform } from 'react-native';

const SIGNED_OUT_CONVERSION_VALUE: SkanConversionValueResponse = {
  fineValue: 0,
  coarseValue: 'low',
};

async function fetchConversionValue(
  authToken: string | null,
  measurementStartedAt: string,
): Promise<SkanConversionValueResponse> {
  if (!authToken) return SIGNED_OUT_CONVERSION_VALUE;
  return getSkanConversionValueApi(measurementStartedAt);
}

export async function syncSkanConversionValue(
  authToken: string | null,
): Promise<void> {
  if (Platform.OS !== 'ios') return;
  if (getAppEnv() !== 'prod') return;

  try {
    await whenDeviceMeasurementHydrated();
    const measurementStartedAt = useDeviceMeasurementStore
      .getState()
      .ensureMeasurementStartedAt();

    const conversionValue = await fetchConversionValue(
      authToken,
      measurementStartedAt,
    );
    const { skanFineValue: appliedFineValue, setSkanFineValue } =
      useDeviceMeasurementStore.getState();
    const isAlreadyApplied =
      appliedFineValue !== null &&
      conversionValue.fineValue <= appliedFineValue;
    if (isAlreadyApplied) return;

    const wasUpdated = await updateSkanConversionValue(
      conversionValue.fineValue,
      conversionValue.coarseValue,
    );
    if (wasUpdated) setSkanFineValue(conversionValue.fineValue);
  } catch (error) {
    logError('skan conversion value sync failed', error);
  }
}
