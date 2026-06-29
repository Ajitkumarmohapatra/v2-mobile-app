import '@/app/global.css';

import { useEffect, useRef } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClientProvider } from '@tanstack/react-query';
import { PostHogProvider } from 'posthog-react-native';
import { logScreenView, setAnalyticsUserId } from '@/analytics/analytics';
import { setCrashUserId } from '@/lib/crash';
import { posthog } from '@/lib/posthog';
import { queryClient } from '@/lib/query-client';
import { useAppBootstrap } from '@/hooks/useAppBootstrap';
import { useAppUpdateGate } from '@/hooks/useAppUpdateGate';
import { usePrivacyShield } from '@/hooks/usePrivacyShield';
import { useAuthStore } from '@/store/useAuthStore';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  useAppBootstrap();
  usePrivacyShield();
  useAppUpdateGate();

  const pathname = usePathname();
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const prevPath = useRef<string | null>(null);

  // Identify analytics + crash reporting with the current user.
  useEffect(() => {
    setAnalyticsUserId(userId);
    setCrashUserId(userId);
  }, [userId]);

  // Emit a screen_view whenever the route changes.
  useEffect(() => {
    if (pathname && pathname !== prevPath.current) {
      prevPath.current = pathname;
      logScreenView(pathname);
    }
  }, [pathname]);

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
