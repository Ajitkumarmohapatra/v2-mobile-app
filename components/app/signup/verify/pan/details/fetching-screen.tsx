import { CardSkeleton } from '@/components/ui-v2/card/card-skeleton';
import { LoadingSpinner } from '@/components/ui-v2/loading-spinner';
import { Page, PageHeading } from '@/components/ui-v2/page';
import { Text, View } from 'react-native';

const bodyClass =
  'font-mulish text-mobile-body-text leading-[150%] text-text-secondary';

/**
 * The two calls this interstitial covers, which take different lengths of time
 * and are about different things. One spinner across both would tell a user
 * waiting on the NSDL check that we are still looking their number up.
 */
export type PanFetchPhase = 'lookup' | 'verify';

const COPY: Record<
  PanFetchPhase,
  {
    leadingText: string;
    highlightedText: string;
    body: string;
    accessibilityLabel: string;
  }
> = {
  lookup: {
    leadingText: 'Fetching your',
    highlightedText: 'PAN details',
    body: "We're looking up your PAN against your mobile number.",
    accessibilityLabel: 'Fetching your PAN details',
  },
  verify: {
    leadingText: 'Verifying your',
    highlightedText: 'PAN',
    body: "We're checking your PAN against the NSDL records.",
    accessibilityLabel: 'Verifying your PAN',
  },
};

/** Fetching PAN details interstitial view (`5174:235762`). */
export function PanFetchingScreen({
  phase = 'lookup',
}: {
  phase?: PanFetchPhase;
}) {
  const copy = COPY[phase];

  return (
    <Page className="bg-bg-page">
      <View className="flex-1 items-center justify-center">
        <View className="w-full items-center gap-2">
          <LoadingSpinner accessibilityLabel={copy.accessibilityLabel} />

          <PageHeading
            className="text-center"
            highlightedText={copy.highlightedText}
            leadingText={copy.leadingText}
          />

          <Text className={`${bodyClass} text-center`}>
            {copy.body}
            {'\n'}This takes a few seconds — please don&apos;t close this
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
