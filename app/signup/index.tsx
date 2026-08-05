import { Button } from '@/components/ui-v2/button';
import { HeroImage } from '@/components/ui-v2/image';
import { AppRoute, href } from '@/lib/routes';
import { useOnboardingStore } from '@/store/onboarding';
import { Redirect, router } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useCallback } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const SPLASH_SCREEN = require('@/assets/images/splash-screen.webp');

/** First-launch welcome — routes to mobile verify when complete. */
export default function SignupWelcomeScreen() {
  const hasCompletedWelcome = useOnboardingStore((s) => s.hasCompletedWelcome);
  const setWelcomeCompleted = useOnboardingStore((s) => s.setWelcomeCompleted);
  const hydrated = useOnboardingStore((s) => s._hasHydrated);

  const handleComplete = useCallback(() => {
    setWelcomeCompleted();
    router.replace(href(AppRoute.SignupVerifyMobile));
  }, [setWelcomeCompleted]);

  if (!hydrated) {
    return <View className="flex-1 bg-bg-page" accessibilityLabel="Loading" />;
  }

  if (hasCompletedWelcome) {
    return <Redirect href={href(AppRoute.SignupVerifyMobile)} />;
  }

  return (
    <View className="w-full flex-1 bg-bg-page">
      <HeroImage contentPosition="center" source={SPLASH_SCREEN} />
      <SafeAreaView
        className="absolute bottom-0 w-full"
        edges={['bottom', 'left', 'right']}
      >
        <View className="mx-auto w-full max-w-readable px-page-gutter pb-8 pt-6 compact:px-page-gutter-compact wide:px-page-gutter-wide">
          <Button
            icon={ArrowRight}
            size="lg"
            widthStyle="fill"
            onPress={handleComplete}
          >
            Get started
          </Button>
        </View>
      </SafeAreaView>
    </View>
  );
}
