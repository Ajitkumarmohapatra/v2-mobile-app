import { Text, View } from 'react-native';

import { PanVerifiedBadge } from '@/components/app/signup/pan/pan-verified-badge';
import { Page } from '@/components/ui-v2/page';

/** Cancellation request raised view — parent auto-continues home. */
export function CancelSuccessScreen() {
  return (
    <Page className="bg-bg-page" scrollable={false}>
      <View className="flex-1 items-center justify-center">
        <View className="w-full items-center gap-space-24">
          <PanVerifiedBadge />

          <Text className="text-center font-helvetica-medium text-mobile-heading-1 leading-[32px] text-text-primary">
            <Text className="text-text-primary">Request </Text>
            <Text className="text-brand-secondary">raised</Text>
          </Text>

          <Text
            className="font-helvetica text-mobile-body-text leading-[14px] text-text-secondary"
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
