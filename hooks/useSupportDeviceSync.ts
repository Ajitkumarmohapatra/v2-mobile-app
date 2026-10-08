import { reportSupportDeviceApi } from '@/api/services/users.service';
import { buildSupportDevicePayload } from '@/lib/device/support-device';
import { createSupportDeviceSync } from '@/lib/device/support-device-sync';
import { logError } from '@/lib/observability';
import { useAuthStore } from '@/store/auth';
import { useEffect } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

const supportDeviceSync = createSupportDeviceSync({
  buildPayload: buildSupportDevicePayload,
  send: reportSupportDeviceApi,
  getActiveAuthToken: () => useAuthStore.getState().token,
  logFailure: (error) => logError('support device sync failed', error),
});

/**
 * Keeps the support device record (`POST /api/v1/users/devices`) current so CX
 * can see which phone, OS and app build a customer is on.
 *
 * Fires after bootstrap for a signed-in session — which covers login, an
 * authenticated cold launch and an account switch (each changes the token) —
 * and again whenever the app returns to the foreground.
 *
 * Deliberately independent of advertising consent and of the prod-only
 * attribution reporter: this record carries no ad identifiers, and support
 * needs it in every environment.
 */
export function useSupportDeviceSync(ready: boolean): void {
  const authToken = useAuthStore((s) => s.token);

  useEffect(() => {
    if (!ready || !authToken) return;

    void supportDeviceSync.sync(authToken);

    const subscription = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        if (nextState !== 'active') return;
        void supportDeviceSync.sync(useAuthStore.getState().token);
      },
    );
    return () => subscription.remove();
  }, [ready, authToken]);
}
