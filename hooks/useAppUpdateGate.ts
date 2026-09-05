import { getAppVersion, isWeb } from '@/config/env';
import { CONFIG_KEYS, ConfigService } from '@/config/services/ConfigService';
import { logWarn } from '@/lib/observability';
import { isBelowMinimumVersion } from '@/lib/utils';
import * as InAppUpdates from 'expo-in-app-updates';
import { useEffect } from 'react';
import { AppState } from 'react-native';

/** Only prompt for native store updates below the configured minimum version. */
export function useAppUpdateGate(): void {
  useEffect(() => {
    if (isWeb || __DEV__) return;

    let cancelled = false;
    const isForeground = (): boolean => AppState.currentState === 'active';

    async function checkRequiredUpdate(): Promise<void> {
      try {
        // Share bootstrap initialization before reading Remote Config.
        await ConfigService.init();
        if (cancelled) return;

        const minimum = ConfigService.getString(CONFIG_KEYS.minVersionRequired);
        if (!isBelowMinimumVersion(getAppVersion(), minimum)) return;
        if (!isForeground()) return;

        const { updateAvailable } = await InAppUpdates.checkForUpdate();
        if (cancelled || !updateAvailable || !isForeground()) return;

        // The native module checks again asynchronously; this JS foreground
        // guard cannot protect activity changes inside that native call.
        await InAppUpdates.startUpdate(true);
      } catch (error) {
        logWarn('App update check skipped', error);
      }
    }

    void checkRequiredUpdate();

    return () => {
      cancelled = true;
    };
  }, []);
}
