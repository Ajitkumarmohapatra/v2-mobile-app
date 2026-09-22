import { logApiError } from '@/lib/observability';
import { useLatestRef } from '@/lib/utils';
import { useCameraPermissions } from 'expo-camera';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Linking, type AppStateStatus } from 'react-native';

type Input = {
  flow: string;
  screen: string;
  onError: (message: string) => void;
};

export type CameraPermissionGate = {
  granted: boolean;
  blocked: boolean;
  loading: boolean;
  asking: boolean;
  /** Re-reads the OS state; returns whether the camera is usable right now. */
  revalidate: () => Promise<boolean>;
  request: () => void;
  openSettings: () => void;
};

export function useCameraPermissionGate(input: Input): CameraPermissionGate {
  const { flow, screen, onError } = input;
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [asking, setAsking] = useState(false);

  const report = useLatestRef(onError);
  const closed = useRef(false);
  const inFlight = useRef(false);
  // Re-armed on every focus, so returning to the screen asks again.
  const askedThisVisit = useRef(false);

  useEffect(() => {
    closed.current = false;
    return () => {
      closed.current = true;
    };
  }, []);

  const read = useCallback(async () => {
    try {
      const next = await getPermission();
      return next.granted;
    } catch (cause) {
      logApiError(cause, {
        api: 'device_camera',
        flow,
        screen,
        action: 'read_permission',
        safePayload: {},
      });
      return false;
    }
  }, [flow, getPermission, screen]);

  const ask = useCallback(async () => {
    if (inFlight.current) return false;
    inFlight.current = true;
    setAsking(true);
    try {
      const next = await requestPermission();
      return next.granted;
    } catch (cause) {
      logApiError(cause, {
        api: 'device_camera',
        flow,
        screen,
        action: 'request_permission',
        safePayload: {},
      });
      report.current("We couldn't open the camera permission prompt.");
      return false;
    } finally {
      inFlight.current = false;
      if (!closed.current) setAsking(false);
    }
  }, [flow, report, requestPermission, screen]);

  const sync = useCallback(async () => {
    if (await read()) return;
    if (askedThisVisit.current) return;
    askedThisVisit.current = true;
    await ask();
  }, [ask, read]);

  useFocusEffect(
    useCallback(() => {
      askedThisVisit.current = false;
      void sync();
      const subscription = AppState.addEventListener(
        'change',
        (state: AppStateStatus) => {
          if (state !== 'active') return;
          askedThisVisit.current = false;
          void sync();
        },
      );
      return () => subscription.remove();
    }, [sync]),
  );

  const openSettings = useCallback(() => {
    void Linking.openSettings().catch((cause) => {
      logApiError(cause, {
        api: 'device_settings',
        flow,
        screen,
        action: 'open_settings',
        safePayload: {},
      });
      report.current('Open Settings › BlinkMoney and turn on Camera access.');
    });
  }, [flow, report, screen]);

  const granted = Boolean(permission?.granted);
  const blocked = Boolean(
    permission && !permission.granted && !permission.canAskAgain,
  );
  const loading = !permission;

  return useMemo(
    () => ({
      granted,
      blocked,
      loading,
      asking,
      revalidate: read,
      request: () => void ask(),
      openSettings,
    }),
    [ask, asking, blocked, granted, loading, openSettings, read],
  );
}
