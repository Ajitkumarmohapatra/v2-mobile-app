import '@/app/global.css';

import { logScreenView, setAnalyticsUserId } from '@/analytics/analytics';
import { identifyCleverTapUser } from '@/analytics/clevertap';
import { posthog } from '@/analytics/posthog';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useAppBootstrap } from '@/hooks/useAppBootstrap';
import { useAppFonts } from '@/hooks/useAppFonts';
import { useAppUpdateGate } from '@/hooks/useAppUpdateGate';
import { usePrivacyShield } from '@/hooks/usePrivacyShield';
import { queryClient } from '@/lib/http';
import { setCrashUserId } from '@/lib/observability';
import { ROUTE_PREFIX } from '@/lib/routes';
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
  const isSignup = pathname.startsWith(ROUTE_PREFIX.signup);
  // SIP setup is the light-only continuation of onboarding (7-step stepper).
  const isOnboardingSip = pathname.startsWith(`${ROUTE_PREFIX.sip}/`);
  const isHome = pathname.startsWith(ROUTE_PREFIX.home);

  useEffect(() => {
    if (isSignup || isOnboardingSip || isHome) {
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
    isSignup,
    isOnboardingSip,
    isHome,
    themePreference,
    systemScheme,
    setColorScheme,
  ]);

  useEffect(() => {
    setAnalyticsUserId(userId);
    setCrashUserId(userId);
    if (userId)
      void identifyCleverTapUser({ identity: userId, mobile: userPhone });
  }, [userId, userPhone]);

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
    <GestureHandlerRootView
      style={{
        width: '100%',
        height: '100%',
        maxWidth: 540,
        marginLeft: 'auto',
        marginRight: 'auto',
        display: 'flex',
      }}
    >
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <PostHogProvider client={posthog}>
            <ErrorBoundary flow="app">
              <Stack screenOptions={{ headerShown: false }} />
            </ErrorBoundary>
          </PostHogProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
