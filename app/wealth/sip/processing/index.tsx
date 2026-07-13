import { Page } from '@/components/ui-v2/page';
import { Stepper } from '@/components/ui/feedback/stepper';
import {
  fontFamilies,
  mobileTextStyles,
  textStyleClassName,
} from '@/lib/theme';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { PanLoadingSpinner } from './_components/pan-loading-spinner';

const bodyClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

const FETCHING_MIN_MS = 2500;

/** App screen — Fetching PAN details loading interstitial (`5174:235762`). */
export default function ProcessingScreen() {
  useEffect(() => {
    const timer = setTimeout(() => {
      router.replace('/wealth/sip/verifying' as Href);
    }, FETCHING_MIN_MS);

    return () => clearTimeout(timer);
  }, []);

  return (
    <Page
      className="bg-bg-page"
      contentClassName="px-space-16"
      scrollable={false}
    >
      <Stepper currentStep={6} totalSteps={7} />

      <View className="flex-1 items-center justify-center">
        <View className="w-full items-center gap-space-8">
          <PanLoadingSpinner />

          <Text
            className="text-center"
            style={{
              fontFamily: fontFamilies.denton.medium,
              fontSize: 32,
              lineHeight: 38.4,
            }}
          >
            <Text className="text-text-primary">Fetching your{'\n'}</Text>
            <Text className="text-brand-secondary">PAN details</Text>
          </Text>

          <Text className={`${bodyClass} text-center`}>
            This usually takes a few seconds. Please don&apos;t{'\n'}close this
            screen.
          </Text>
        </View>
      </View>
    </Page>
  );
}
