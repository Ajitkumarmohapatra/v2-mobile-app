import { Text, View } from 'react-native';

import { Stepper } from '@/components/app/signup/_shared';
import { CardSkeleton } from '@/components/ui-v2/card/card-skeleton';
import { LoadingSpinner } from '@/components/ui-v2/loading-spinner';
import { Page, PageHeading } from '@/components/ui-v2/page';

const bodyClass =
  'font-mulish text-mobile-body-text leading-[150%] text-text-secondary';

/** Fetching PAN details interstitial view (`5174:235762`). */
export function PanFetchingScreen() {
  return (
    <Page className="bg-bg-page">
      <Stepper currentStep={6} totalSteps={7} />

      <View className="flex-1 items-center justify-center">
        <View className="w-full items-center gap-2">
          <LoadingSpinner accessibilityLabel="Fetching your PAN details" />

          <PageHeading
            className="text-center"
            highlightedText="PAN details"
            leadingText="Fetching your"
          />

          <Text className={`${bodyClass} text-center`}>
            This usually takes a few seconds. Please don&apos;t{'\n'}close this
            screen.
          </Text>
          <View className="mt-6 w-full gap-2">
            <CardSkeleton height={3.5} />
            <CardSkeleton height={3.5} />
            <CardSkeleton height={3.5} />
          </View>
        </View>
      </View>
    </Page>
  );
}
