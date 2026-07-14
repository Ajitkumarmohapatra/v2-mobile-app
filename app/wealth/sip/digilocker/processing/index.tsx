import { ROUTES } from '@/lib/routes';
import { Page } from '@/components/ui-v2/page';
import { Stepper } from '@/components/ui/feedback/stepper';
import { mobileTextStyles, textStyleClassName, textStyleProps } from '@/lib/theme';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Image, Text, View } from 'react-native';

import { PanLoadingSpinner } from '@/app/signup/pan/_components/pan-loading-spinner';

const DIGILOCKER_STEPS = require('@/assets/images/verification/digilocker-steps.png');

const bodyClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

const REDIRECT_MIN_MS = 3000;

/**
 * App screen — DigiLocker redirect loading (`4960:25905`).
 * Shown after user taps Continue to DigiLocker.
 */
export default function DigilockerProcessingScreen() {
  useEffect(() => {
    const timer = setTimeout(() => {
      router.replace(ROUTES.digilockerVerified);
    }, REDIRECT_MIN_MS);

    return () => clearTimeout(timer);
  }, []);

  return (
    <Page className="bg-bg-page" contentClassName="gap-space-24">
      <Stepper currentStep={6} totalSteps={7} />

      <View className="w-full items-center gap-space-8 pb-space-32">
        <PanLoadingSpinner />

        <Text
          className="text-center"
          style={textStyleProps(mobileTextStyles.h1)}
        >
          <Text className="text-text-primary">Redirecting you to </Text>
          <Text className="text-brand-secondary">Digilocker</Text>
        </Text>

        <Text className={`${bodyClass} text-center`}>
          Hang on, this takes a few seconds.{'\n'}Don&apos;t close this screen
        </Text>

        <View
          className="mt-space-8 w-full overflow-hidden rounded-small-card"
          style={{ aspectRatio: 393 / 423 }}
        >
          <Image
            accessibilityIgnoresInvertColors
            accessibilityLabel="DigiLocker document fetch steps"
            resizeMode="cover"
            source={DIGILOCKER_STEPS}
            style={{
              position: 'absolute',
              top: '-38%',
              left: 0,
              width: '100%',
              height: '200%',
            }}
          />
        </View>
      </View>
    </Page>
  );
}
