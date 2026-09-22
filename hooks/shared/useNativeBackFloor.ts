import {
  APP_ENTRY_PARAM,
  isAppEntryRoute,
  isLaunchEntryParam,
} from '@/lib/navigation/app-entry-routes';
import { returnToScreen } from '@/lib/navigation/back-routing';
import { homeRoute } from '@/lib/routes';
import { router, useGlobalSearchParams, usePathname } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { BackHandler, Platform } from 'react-native';

export function useNativeBackFloor(): void {
  const pathname = usePathname();

  // The launch marker rides in the query string, which `usePathname` cannot
  // see. Read at the root so it is available whichever screen is showing.
  const params = useGlobalSearchParams();
  const launchEntry = isLaunchEntryParam(
    params[APP_ENTRY_PARAM] as string | string[] | undefined,
  );

  const onHardwareBack = useEffectEvent((): boolean => {
    if (router.canGoBack()) {
      router.back();
      return true;
    }

    if (isAppEntryRoute(pathname)) return false;
    // Sent here by the launch gate, so Home is not behind this screen —
    // Home is what resolves *to* it. Closing is the only honest answer.
    if (launchEntry) return false;

    returnToScreen(homeRoute());
    return true;
  });

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const subscription = BackHandler.addEventListener('hardwareBackPress', () =>
      onHardwareBack(),
    );
    return () => subscription.remove();
  }, []);
}
