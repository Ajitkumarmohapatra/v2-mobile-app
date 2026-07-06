import '@/app/global.css';

import { logScreenView, setAnalyticsUserId } from '@/analytics/analytics';
import { identifyCleverTapUser } from '@/analytics/clevertap';
import { posthog } from '@/analytics/posthog';
import { useAppBootstrap } from '@/hooks/useAppBootstrap';
import { useAppFonts } from '@/hooks/useAppFonts';
import { useAppUpdateGate } from '@/hooks/useAppUpdateGate';
import { usePrivacyShield } from '@/hooks/usePrivacyShield';
import { queryClient } from '@/lib/http';
import { setCrashUserId } from '@/lib/observability';
import { useAuthStore } from '@/store/auth';
import { useThemeStore } from '@/store/theme';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'nativewind';
import { PostHogProvider } from 'posthog-react-native';
import { useEffect, useRef } from 'react';
import { useColorScheme as useSystemColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  useAppBootstrap();
  usePrivacyShield();
  useAppUpdateGate();
  const fontsLoaded = useAppFonts();

  const pathname = usePathname();
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const userPhone = useAuthStore((s) => s.user?.phone ?? null);
  const themePreference = useThemeStore((s) => s.themePreference);
  const systemScheme = useSystemColorScheme();
  const { setColorScheme } = useColorScheme();
  const prevPath = useRef<string | null>(null);
  const isComponentGallery =
    pathname === '/' || pathname === '/index' || pathname.endsWith('/index');
  const isOnboarding = pathname.startsWith('/onboarding');

  // Apply light/dark so `global.css` token variables resolve correctly.
  useEffect(() => {
    if (isComponentGallery || isOnboarding) {
      setColorScheme('light');
      return;
    }

    const resolvedSystem =
      systemScheme === 'dark' || systemScheme === 'light'
        ? systemScheme
        : 'light';
    const scheme =
      themePreference === 'system' ? resolvedSystem : themePreference;
    setColorScheme(scheme);
  }, [
    isComponentGallery,
    isOnboarding,
    themePreference,
    systemScheme,
    setColorScheme,
  ]);

  // Identify analytics + crash reporting with the current user.
  useEffect(() => {
    setAnalyticsUserId(userId);
    setCrashUserId(userId);
    // CleverTap identification + channel opt-ins (location/mobile/device only).
    if (userId)
      void identifyCleverTapUser({ identity: userId, mobile: userPhone });
  }, [userId, userPhone]);

  // Emit a screen_view whenever the route changes.
  useEffect(() => {
    if (pathname && pathname !== prevPath.current) {
      prevPath.current = pathname;
      logScreenView(pathname);
    }
  }, [pathname]);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <PostHogProvider client={posthog}>
            <Stack screenOptions={{ headerShown: false }} />
          </PostHogProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
