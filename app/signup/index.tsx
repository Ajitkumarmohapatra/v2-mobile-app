import { SplashScreen } from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { ROUTES } from '@/lib/routes';
import { useOnboardingStore } from '@/store/onboarding';
import { Redirect, router } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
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
        <Button
          icon={ArrowRight}
          size="lg"
          widthStyle="fill"
          onPress={handleComplete}
        >
          Get started
        </Button>
      </View>
    </View>
  );
}
