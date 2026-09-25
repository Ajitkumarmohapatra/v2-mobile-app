import { PanVerifiedBadge } from '@/components/app/signup/pan/pan-verified-badge';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeading } from '@/components/ui-v2/page';
import { Text, View } from 'react-native';

export function DigilockerVerifiedScreen({
  approved,
  onContinue,
}: {
  approved: boolean;
  onContinue: () => void;
}) {
  return (
    <Page className="bg-bg-page">
      <View className="flex-1 items-center justify-center">
        <View className="w-full items-center gap-6">
          <PanVerifiedBadge />

          <PageHeading
            className="text-center"
            highlightedText={approved ? 'verified' : 'submitted'}
            leadingText="KYC"
          />
          {!approved ? (
            <Text className="text-center font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
              Your KYC has been submitted for approval. Confirm your investment
              now — we’ll process it once your KYC is approved.
            </Text>
          ) : null}
        </View>
      </View>
      <PageFooter>
        <Button size="lg" widthStyle="fill" onPress={onContinue}>
          Continue
        </Button>
      </PageFooter>
    </Page>
  );
}
