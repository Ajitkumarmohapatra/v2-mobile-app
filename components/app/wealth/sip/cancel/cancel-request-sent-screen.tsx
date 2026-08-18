import { PanVerifiedBadge } from '@/components/app/signup/pan/pan-verified-badge';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeading } from '@/components/ui-v2/page';
import { Text, View } from 'react-native';

export interface CancelRequestSentScreenProps {
  /** Re-opens WhatsApp on the same prefilled message. */
  onReopenWhatsApp: () => void;
  onGoHome: () => void;
}

/**
 * Shown once WhatsApp has been handed the prefilled cancellation request.
 *
 * Deliberately not "Request raised". Nothing has been submitted at this point:
 * the app opened a chat with the message written out, and the user still has to
 * send it. Claiming the cancellation was accepted — which this screen used to,
 * back when it followed a `cancel` API call — would leave a user who never hit
 * send believing their debits had stopped.
 */
export function CancelRequestSentScreen({
  onReopenWhatsApp,
  onGoHome,
}: CancelRequestSentScreenProps) {
  return (
    <Page className="bg-bg-page">
      <View className="flex-1 items-center justify-center">
        <View className="w-full items-center gap-6">
          <PanVerifiedBadge />

          <PageHeading
            className="text-center"
            highlightedText="WhatsApp"
            leadingText="Continue on"
          />

          <Text
            className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary"
            style={{ textAlign: 'center' }}
          >
            We&apos;ve opened a chat with our support team and filled in your
            SIP details. Send that message and the team will process the
            cancellation — your plan stays active until they confirm it.
          </Text>
        </View>
      </View>

      <PageFooter className="gap-2">
        <Button size="lg" widthStyle="fill" onPress={onReopenWhatsApp}>
          Open WhatsApp again
        </Button>
        <Button
          size="lg"
          variant="secondary"
          widthStyle="fill"
          onPress={onGoHome}
        >
          Go to home
        </Button>
      </PageFooter>
    </Page>
  );
}
