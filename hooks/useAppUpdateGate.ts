import { isWeb } from '@/config/env';
import { logError } from '@/lib/observability';
import * as InAppUpdates from 'expo-in-app-updates';
import { useEffect } from 'react';

/**
 * Prompts for native store updates on launch (Play in-app updates / App Store
 * version check via expo-in-app-updates). Best-effort: failures never block
 * the app.
 */
export function useAppUpdateGate(): void {
  useEffect(() => {
    if (isWeb) return;
    InAppUpdates.checkAndStartUpdate(true).catch((err) => {
      logError('App update check failed', err);
    });
  }, []);
}
