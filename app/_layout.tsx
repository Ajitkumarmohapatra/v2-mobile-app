import '@/app/global.css';

import { logScreenView, setAnalyticsUserId } from '@/analytics/analytics';
import { identifyCleverTapUser } from '@/analytics/clevertap';
import { posthog } from '@/analytics/posthog';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useAppBootstrap } from '@/hooks/useAppBootstrap';
import { useAppFonts } from '@/hooks/useAppFonts';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useAppUpdateGate } from '@/hooks/useAppUpdateGate';
import { usePrivacyShield } from '@/hooks/usePrivacyShield';
import { queryClient } from '@/lib/http';
import { setCrashUserId } from '@/lib/observability';
import { useThemeColors } from '@/lib/theme';
import { useAuthStore } from '@/store/auth';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import { PostHogProvider } from 'posthog-react-native';
import { useEffect, useRef } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

/**
 * SIP setup screens that are only reachable once the order's bank is linked, and
 * are therefore past the point where its amount, fund or bank may change.
 */
const SIP_LOCKED_SCREENS = [
  'wealth/sip/bank-account/mandate/index',
  'wealth/sip/bank-account/mandate/create',
  'wealth/sip/bank-account/mandate/verify',
  'wealth/additional-details/index',
  'wealth/additional-details/compliance',
  'wealth/kyc/digilocker/index',
  'wealth/kyc/signature',
  'wealth/sip/consent/index',
] as const;

export default function RootLayout() {
  useAppBootstrap();
  usePrivacyShield();
  useAppUpdateGate();
  const fontsLoaded = useAppFonts();

  const pathname = usePathname();
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const userPhone = useAuthStore((s) => s.user?.phone ?? null);
  const prevPath = useRef<string | null>(null);

  // Owns the color scheme for the whole tree — see `useAppTheme`.
  useAppTheme();
  const { colorScheme } = useColorScheme();
  const themeColors = useThemeColors();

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
        backgroundColor: themeColors.bg.page,
      }}
    >
      {/* `auto` would follow the OS, not the user's in-app choice. */}
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <PostHogProvider client={posthog}>
            <ErrorBoundary flow="app">
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: themeColors.bg.page },
                }}
              >
                {/*
                  Every screen a SIP reaches after its bank is linked. The header
                  button and Android hardware back both `replace` to that order's
                  details page; the iOS swipe would bypass both and pop straight
                  onto a setup screen the order has already moved past, so it is
                  turned off here rather than guarded per screen.
                */}
                {SIP_LOCKED_SCREENS.map((name) => (
                  <Stack.Screen
                    key={name}
                    name={name}
                    options={{ gestureEnabled: false }}
                  />
                ))}
              </Stack>
            </ErrorBoundary>
          </PostHogProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
