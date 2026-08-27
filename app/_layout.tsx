import { logScreenView, setAnalyticsUserId } from '@/analytics/analytics';
import { identifyCleverTapUser } from '@/analytics/clevertap';
import { posthog } from '@/analytics/posthog';
import '@/app/global.css';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useNativeBackFloor } from '@/hooks/shared';
import { OnboardingBootstrapOwner } from '@/hooks/signup/useOnboardingBootstrapOwner';
import { useAppBootstrap } from '@/hooks/useAppBootstrap';
import { useAppFonts } from '@/hooks/useAppFonts';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useAppUpdateGate } from '@/hooks/useAppUpdateGate';
import { usePrivacyShield } from '@/hooks/usePrivacyShield';
import { useReferralAttribution } from '@/hooks/useReferralAttribution';
import {
  drainInstallReferrerSync,
  reportDeviceAttributionForSession,
} from '@/lib/attribution';
import { HapticsProvider } from '@/lib/haptics';
import { queryClient } from '@/lib/http';
import { markNotificationRouterReady } from '@/lib/notifications';
import { setCrashUserId } from '@/lib/observability';
import { useThemeColors } from '@/lib/theme';
import { useAuthStore } from '@/store/auth';
import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import { PostHogProvider } from 'posthog-react-native';
import { useEffect, useRef } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const { ready } = useAppBootstrap();
  // Above the router and every auth gate on purpose — an install referrer or a
  // referral link has to be banked before any screen can navigate away from it.
  useReferralAttribution();
  usePrivacyShield();
  useAppUpdateGate();
  useNativeBackFloor();
  const fontsLoaded = useAppFonts();

  const pathname = usePathname();
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const userPhone = useAuthStore((s) => s.user?.phone ?? null);
  const authToken = useAuthStore((s) => s.token);
  const prevPath = useRef<string | null>(null);

  // Owns the color scheme for the whole tree — see `useAppTheme`.
  useAppTheme();
  const { colorScheme } = useColorScheme();
  const themeColors = useThemeColors();

  useEffect(() => {
    markNotificationRouterReady();
  }, []);

  useEffect(() => {
    setAnalyticsUserId(userId);
    setCrashUserId(userId);
    if (userId)
      void identifyCleverTapUser({ identity: userId, mobile: userPhone });
  }, [userId, userPhone]);

  useEffect(() => {
    if (!ready) return;

    // Joins the ad click to the account: the reporter itself is idempotent per
    // token, so re-running on an unrelated auth-state change costs nothing.
    void reportDeviceAttributionForSession(authToken);

    // Drain the install-referrer outbox on every launch and on every auth
    // change. A referrer captured while the device was offline, or lost to a
    // 5xx or an app kill mid-request, is delivered here instead of being
    // dropped. No-ops when the outbox is empty or the backend already
    // acknowledged this install, so it is safe to run on any state change.
    void drainInstallReferrerSync();
  }, [ready, authToken]);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    // Recover a session the keychain would not yield at launch.
    //
    // `WHEN_UNLOCKED_THIS_DEVICE_ONLY` means a locked device cannot be read at
    // all, and a background push can mount the app in exactly that state. The
    // auth store treats that as "unknown, changed nothing" rather than as a
    // logout, so the session is still on disk — it just needs asking again once
    // the device is unlocked, which is what becoming active implies.
    const retry = (state: AppStateStatus) => {
      if (state !== 'active') return;
      if (!useAuthStore.getState()._storageUnavailable) return;
      void useAuthStore.persist.rehydrate();
    };
    retry(AppState.currentState);
    const unlockSubscription = AppState.addEventListener('change', retry);
    return () => unlockSubscription.remove();
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      // TanStack pauses interval polling while the app is not visible.
      // Foreground does not trigger a blanket refetch
      // (`refetchOnWindowFocus` stays false); focused screens keep ownership
      // of any explicit recovery they need.
      focusManager.setFocused(AppState.currentState === 'active');
      const subscription = AppState.addEventListener('change', (state) => {
        focusManager.setFocused(state === 'active');
      });
      return () => {
        subscription?.remove();
        focusManager.setFocused(undefined);
      };
    }
  }, []);

  useEffect(() => {
    // `/` is skipped on purpose: it is the home shell, whose three states are
    // a query parameter this pathname cannot see. It logs its own screen views
    // — see `HomeShell` — and double-logging invest here would hide the split.
    // Still recorded as the previous path, so leaving Home and coming back to
    // the screen before it logs that screen again.
    if (pathname === '/') {
      prevPath.current = pathname;
      return;
    }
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
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <SafeAreaProvider>
        <KeyboardProvider>
          <QueryClientProvider client={queryClient}>
            <OnboardingBootstrapOwner />
            <PostHogProvider client={posthog}>
              <HapticsProvider>
                <ErrorBoundary flow="app">
                  <Stack
                    screenOptions={{
                      headerShown: false,
                      contentStyle: { backgroundColor: themeColors.bg.page },
                    }}
                  />
                </ErrorBoundary>
              </HapticsProvider>
            </PostHogProvider>
          </QueryClientProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
