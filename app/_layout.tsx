import { logScreenView, setAnalyticsUserId } from '@/analytics/analytics';
import { identifyCleverTapUser } from '@/analytics/clevertap';
import { posthog } from '@/analytics/posthog';
import { applyMetaTrackingConsent } from '@/analytics/tools/meta/meta.analytics';
import '@/app/global.css';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useNativeBackFloor } from '@/hooks/shared';
import { OnboardingBootstrapOwner } from '@/hooks/signup/useOnboardingBootstrapOwner';
import { useAppBootstrap } from '@/hooks/useAppBootstrap';
import { useAppFonts } from '@/hooks/useAppFonts';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useAppUpdateGate } from '@/hooks/useAppUpdateGate';
import { usePrivacyShield } from '@/hooks/usePrivacyShield';
import { useQuickActions } from '@/hooks/useQuickActions';
import { useReferralAttribution } from '@/hooks/useReferralAttribution';
import { useSupportDeviceSync } from '@/hooks/useSupportDeviceSync';
import {
  drainInstallReferrerSync,
  initiateGoogleOnDeviceConversion,
  refreshTrackingConsent,
  reportDeviceAttributionForSession,
  syncSkanConversionValue,
} from '@/lib/attribution';
import { HapticsProvider } from '@/lib/haptics';
import { queryClient } from '@/lib/http';
import { markNotificationRouterReady } from '@/lib/notifications';
import { logError, setCrashUserId } from '@/lib/observability';
import { useActiveTheme, useThemeColors } from '@/lib/theme';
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
  useSupportDeviceSync(ready);
  useReferralAttribution();
  usePrivacyShield();
  useAppUpdateGate();
  useQuickActions();
  useNativeBackFloor();
  const fontsLoaded = useAppFonts();

  const pathname = usePathname();
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const userPhone = useAuthStore((s) => s.user?.phone ?? null);
  const authToken = useAuthStore((s) => s.token);
  const prevPath = useRef<string | null>(null);

  useAppTheme();
  const { colorScheme } = useColorScheme();
  const themeColors = useThemeColors();
  const activeTheme = useActiveTheme();

  useEffect(() => {
    markNotificationRouterReady();
  }, []);

  useEffect(() => {
    setAnalyticsUserId(userId, { app_theme: activeTheme });
    setCrashUserId(userId);
    if (userId)
      void identifyCleverTapUser({ identity: userId, mobile: userPhone });
  }, [activeTheme, userId, userPhone]);

  useEffect(() => {
    if (!ready) return;

    void reportDeviceAttributionForSession(authToken).catch(
      (error: unknown) => {
        logError('device attribution reporting failed', error);
      },
    );

    void drainInstallReferrerSync();
    void syncSkanConversionValue(authToken);
  }, [ready, authToken]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (!ready) return;

    let isSubscribed = true;
    let foregroundSync: Promise<void> | null = null;

    const syncAttributionOnForeground = async () => {
      const consent = await refreshTrackingConsent();
      applyMetaTrackingConsent(consent);
      if (!isSubscribed) return;

      void drainInstallReferrerSync();
      await reportDeviceAttributionForSession(authToken);
      await syncSkanConversionValue(authToken);
    };

    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState !== 'active') return;
      if (foregroundSync) return;

      foregroundSync = syncAttributionOnForeground()
        .catch((error: unknown) => {
          logError('device attribution foreground sync failed', error);
        })
        .finally(() => {
          foregroundSync = null;
        });
    };
    const subscription = AppState.addEventListener(
      'change',
      handleAppStateChange,
    );

    return () => {
      isSubscribed = false;
      subscription.remove();
    };
  }, [ready, authToken]);

  useEffect(() => {
    if (!ready) return;
    if (!authToken) return;
    void initiateGoogleOnDeviceConversion(userPhone);
  }, [ready, authToken, userPhone]);

  useEffect(() => {
    if (Platform.OS === 'web') return;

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
