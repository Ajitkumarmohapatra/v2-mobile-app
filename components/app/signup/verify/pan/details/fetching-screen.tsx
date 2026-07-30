import { Text, View } from 'react-native';

import { Stepper } from '@/components/app/signup/_shared';
import { CardSkeleton } from '@/components/ui-v2/card/card-skeleton';
import { Page } from '@/components/ui-v2/page';

import { PanLoadingSpinner } from '@/components/app/signup/pan/pan-loading-spinner';

const bodyClass =
  'font-helvetica text-mobile-body-text leading-[14px] text-text-secondary';

/** Fetching PAN details interstitial view (`5174:235762`). */
export function PanFetchingScreen() {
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

          <Text className="text-center font-helvetica-medium text-mobile-heading-1 leading-[32px] text-text-primary">
            <Text className="text-text-primary">Fetching your{'\n'}</Text>
            <Text className="text-brand-secondary">PAN details</Text>
          </Text>

          <Text className={`${bodyClass} text-center`}>
            This usually takes a few seconds. Please don&apos;t{'\n'}close this
            screen.
          </Text>
          <View className="mt-space-24 w-full gap-space-8">
            <CardSkeleton height={3.5} />
            <CardSkeleton height={3.5} />
            <CardSkeleton height={3.5} />
          </View>
        </View>
      </View>
    </Page>
  );
}
