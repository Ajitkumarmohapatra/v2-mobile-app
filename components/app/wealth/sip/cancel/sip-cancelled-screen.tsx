import { PanVerifiedBadge } from '@/components/app/signup/pan/pan-verified-badge';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeading } from '@/components/ui-v2/page';
import { Text, View } from 'react-native';

export interface SipCancelledScreenProps {
  onGoHome: () => void;
}

/**
 * Shown once `POST /wealth/investment-order/:id/cancel` has come back.
 *
 * It reports a cancellation because one happened — core-server cancels the
 * purchase plan at the fund house before it answers. This screen replaced a
 * WhatsApp handoff, which could only ever say a message had been drafted.
 *
 * The instalment caveat stays: a debit already submitted to the bank settles on
 * its own schedule, and telling a user every payment has stopped when one is
 * still in flight is the same wrong answer in the other direction.
 */
export function SipCancelledScreen({ onGoHome }: SipCancelledScreenProps) {
  return (
    <Page className="bg-bg-page">
      <View className="flex-1 items-center justify-center">
        <View className="w-full items-center gap-6">
          <PanVerifiedBadge />

          <PageHeading
            className="text-center"
            highlightedText="cancelled"
            leadingText="Your SIP is"
          />

          <Text
            className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary"
            style={{ textAlign: 'center' }}
          >
            Future payments for this plan have stopped. A payment already in
            progress may still complete. The units you own stay invested — you
            can withdraw them any time.
          </Text>
        </View>
      </View>

      <PageFooter>
        <Button size="lg" widthStyle="fill" onPress={onGoHome}>
          Go to home
        </Button>
      </PageFooter>
    </Page>
  );
}
