import { Check } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { Badge } from '@/components/ui-v2/badge';
import { CardSkeleton } from '@/components/ui-v2/card';
import { LoadingSpinner } from '@/components/ui-v2/loading-spinner';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { PageHeading } from '@/components/ui-v2/page';

/**
 * Post-consent waiting view: the order is placed and the backend has not yet
 * said whether it becomes a SIP.
 *
 * Reads as an interstitial rather than an error card — the ring plus the
 * skeletons of the summary that is coming say "this screen is still filling
 * in", which a static `FeedbackState` cannot. The badge is the one thing that
 * *is* settled, so it is stated as fact while everything else waits.
 */
export function SipSettlingState() {
  return (
    <View className="flex-1 items-center justify-center">
      <View className="w-full items-center gap-2">
        <LoadingSpinner accessibilityLabel="Setting up your investment" />

        <PageHeading
          className="text-center"
          highlightedText="your investment"
          leadingText="Setting up"
        />

        <Text className="text-center font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          We&apos;re confirming the order with the AMC. This usually takes a few
          moments — please don&apos;t close this screen.
        </Text>

        <Badge
          className="mt-2"
          icon={
            <NativeWindLucideIcon
              className="text-semantic-success"
              icon={Check}
              size={16}
            />
          }
          size="sm"
          variant="success"
        >
          Consent verified
        </Badge>

        <View className="mt-6 w-full gap-2">
          <CardSkeleton height={3.5} />
          <CardSkeleton height={3.5} />
          <CardSkeleton height={3.5} />
        </View>
      </View>
    </View>
  );
}
