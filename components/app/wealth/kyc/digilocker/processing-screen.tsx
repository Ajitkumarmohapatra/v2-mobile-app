import { LoadingSpinner } from '@/components/ui-v2/loading-spinner';
import { Image } from '@/components/ui-v2/nativewind-image';
import { Page, PageHeading } from '@/components/ui-v2/page';
import { RemoteImage, remoteImageSource } from '@/lib/assets';
import { Text, View } from 'react-native';

const DIGILOCKER_STEPS = remoteImageSource(RemoteImage.DigilockerSteps);

const bodyClass =
  'font-mulish text-mobile-body-text leading-[150%] text-text-secondary';

export interface DigilockerProcessingScreenProps {
  /**
   * `verifying` is the view a user sees on the way *back*. Telling someone who
   * has just finished DigiLocker that we are redirecting them to DigiLocker is
   * how a completed verification reads as one about to be done all over again.
   */
  stage?: 'redirecting' | 'verifying';
}

const COPY = {
  redirecting: {
    leadingText: 'Redirecting you to',
    highlightedText: 'Digilocker',
    label: 'Redirecting you to DigiLocker',
    body: `Hang on, this takes a few seconds.\nDon't close this screen`,
  },
  verifying: {
    leadingText: 'Confirming your',
    highlightedText: 'verification',
    label: 'Confirming your verification',
    body: `We're checking this with our records.\nDon't close this screen`,
  },
} as const;

/** DigiLocker redirect loading view (`4960:25905`). */
export function DigilockerProcessingScreen({
  stage = 'redirecting',
}: DigilockerProcessingScreenProps) {
  const copy = COPY[stage];

  return (
    <Page className="bg-bg-page" contentClassName="gap-6">
      <View className="w-full items-center gap-2 pb-4">
        <LoadingSpinner accessibilityLabel={copy.label} />

        <PageHeading
          className="text-center"
          highlightedText={copy.highlightedText}
          leadingText={copy.leadingText}
        />

        <Text className={`${bodyClass} text-center`}>{copy.body}</Text>

        <View
          className="mt-2 w-full  overflow-hidden rounded-xl"
          style={{ aspectRatio: 393 / 423 }}
        >
          <Image
            accessibilityIgnoresInvertColors
            accessibilityLabel="DigiLocker document fetch steps"
            contentFit="cover"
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
