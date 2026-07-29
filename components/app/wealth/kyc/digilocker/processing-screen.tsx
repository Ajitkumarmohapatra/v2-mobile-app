import { Image, Text, View } from 'react-native';

import { Stepper } from '@/components/app/signup/_shared';
import { PanLoadingSpinner } from '@/components/app/signup/pan/pan-loading-spinner';
import { Page } from '@/components/ui-v2/page';
import {
  mobileTextStyles,
  textStyleClassName,
  textStyleProps,
} from '@/lib/theme';

const DIGILOCKER_STEPS = require('@/assets/images/verification/digilocker-steps.webp');

const bodyClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

/** DigiLocker redirect loading view (`4960:25905`). */
export function DigilockerProcessingScreen() {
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
