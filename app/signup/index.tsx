import { ROUTES } from '@/lib/routes';
import { AppButton } from '@/components/ui/button/button';
import { SplashScreen } from '@/components/ui/media/splash-screen';
import { useOnboardingStore } from '@/store/onboarding';
import { Redirect, router } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** First-launch welcome — routes to mobile verify when complete. */
export default function SignupWelcomeScreen() {
  const insets = useSafeAreaInsets();
  const hasCompletedWelcome = useOnboardingStore((s) => s.hasCompletedWelcome);
  const setWelcomeCompleted = useOnboardingStore((s) => s.setWelcomeCompleted);
  const hydrated = useOnboardingStore((s) => s._hasHydrated);

  const handleComplete = useCallback(() => {
    setWelcomeCompleted();
    router.replace(ROUTES.signupVerifyMobile);
  }, [setWelcomeCompleted]);

  if (!hydrated) {
    return <View className="flex-1 bg-bg-page" accessibilityLabel="Loading" />;
  }

  if (hasCompletedWelcome) {
    return <Redirect href={ROUTES.signupVerifyMobile} />;
  }

  return (
    <View
      className="flex-1 bg-bg-page"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <SplashScreen className="flex-1" />
      <View className="px-space-16 pb-space-32">
        <AppButton showTrailingArrow size="large" onPress={handleComplete}>
          Get started
        </AppButton>
      </View>
    </View>
  );
}
