import { LoadingSpinner } from '@/components/ui-v2/loading-spinner';
import { Page, PageHeading } from '@/components/ui-v2/page';
import { Image, Text, View } from 'react-native';

const DIGILOCKER_STEPS = require('@/assets/images/verification/digilocker-steps.webp');

const bodyClass =
  'font-mulish text-mobile-body-text leading-[150%] text-text-secondary';

/** DigiLocker redirect loading view (`4960:25905`). */
export function DigilockerProcessingScreen() {
  return (
    <Page className="bg-bg-page" contentClassName="gap-6">
      <View className="w-full items-center gap-2 pb-4">
        <LoadingSpinner accessibilityLabel="Redirecting you to DigiLocker" />

        <PageHeading
          className="text-center"
          highlightedText="Digilocker"
          leadingText="Redirecting you to"
        />

        <Text className={`${bodyClass} text-center`}>
          Hang on, this takes a few seconds.{'\n'}Don&apos;t close this screen
        </Text>

        <View
          className="mt-2 w-full overflow-hidden rounded-small-card"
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
