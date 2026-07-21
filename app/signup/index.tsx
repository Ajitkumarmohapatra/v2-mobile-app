import { Button } from '@/components/ui-v2/button';
import { AppRoute, href } from '@/lib/routes';
import { useOnboardingStore } from '@/store/onboarding';
import { Image } from 'expo-image';
import { Redirect, router } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useCallback } from 'react';
import { View } from 'react-native';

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
      <Image
        accessibilityIgnoresInvertColors
        contentFit="cover"
        source={SPLASH_SCREEN}
        style={{ width: '100%', height: '100%' }}
      />
      <View className="absolute bottom-0 h-fit w-full px-6 pb-12">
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
