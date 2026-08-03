import { Text, View } from 'react-native';

import { PanVerifiedBadge } from '@/components/app/signup/pan/pan-verified-badge';
import { Page, PageHeading } from '@/components/ui-v2/page';

/** Cancellation request raised view — parent auto-continues home. */
export function CancelSuccessScreen() {
  return (
    <Page className="bg-bg-page" scrollable={false}>
      <View className="flex-1 items-center justify-center">
        <View className="w-full items-center gap-space-24">
          <PanVerifiedBadge />

          <PageHeading
            className="text-center"
            highlightedText="raised"
            leadingText="Request "
          />

          <Text
            className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary"
            style={{ textAlign: 'center' }}
          >
            Your cancellation request has been submitted. We&apos;ll process it
            and stop future debits shortly.
          </Text>
        </View>
      </View>
    </Page>
  );
}
