import { hasScreenBackClaim } from '@/hooks/shared/useScreenBack';
import { isAppEntryRoute } from '@/lib/navigation/app-entry-routes';
import { returnToScreen } from '@/lib/navigation/back-routing';
import { homeRoute } from '@/lib/routes';
import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';

export function useNativeBackFloor(): void {
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (hasScreenBackClaim()) return false;

        if (router.canGoBack()) {
          router.back();
          return true;
        }

        if (isAppEntryRoute(pathnameRef.current)) return false;

        returnToScreen(homeRoute());
        return true;
      },
    );
    return () => subscription.remove();
  }, []);
}
