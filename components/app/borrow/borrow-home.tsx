import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { usePortfolioSummaryQuery } from '@/api/queries/wealth/useWealthQueries';
import { FeedbackState } from '@/components/app/_shared';
import { BorrowBanner } from '@/components/app/borrow/borrow-banner';
import { CreditUnlockCard } from '@/components/app/borrow/credit-unlock-card';
import { HOME_BODY } from '@/components/app/home/home-body';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { PageScroll } from '@/components/ui-v2/page';
import { errorCopy } from '@/lib/errors';
import { startNewSip } from '@/lib/wealth/sip-navigation';
import { Text, View } from 'react-native';

/** Minimum invested balance (INR) required to unlock the credit line. */
const CREDIT_UNLOCK_THRESHOLD = 25_000;

/**
 * The Borrow state of the home shell — `/?tab=borrow`.
 *
 * No onboarding gate of its own: `/` resolves the gate before the shell
 * renders at all, so a second one here was a duplicate query tree and a
 * redirect racing the first.
 */
export function BorrowHome() {
  const summary = usePortfolioSummaryQuery();

  if (summary.isPending) {
    return (
      <PageScroll {...HOME_BODY} contentClassName="gap-6">
        <CardSkeleton height={20} />
        <CardSkeleton height={9} />
        <CardSkeleton height={3} radius={0.75} />
      </PageScroll>
    );
  }

  // Only this section goes dark — the shell's header and tabs stay up, so a
  // failed portfolio read never strands the user here.
  if (summary.isError && !summary.data) {
    return (
      <PageScroll {...HOME_BODY}>
        <View className="w-full flex-1 justify-center">
          <FeedbackState
            actionLabel="Try Again"
            description={errorCopy(summary.error, {
              api: 'wealth/portfolio/summary',
              fallback: 'Check your connection and try again.',
            })}
            loading={summary.isFetching}
            title="Couldn't continue"
            onAction={() => {
              logEvent(ANALYTICS_EVENT_NAMES.BORROW_RETRY);
              void summary.refetch();
            }}
          />
        </View>
      </PageScroll>
    );
  }

  const invested = summary.data?.totalInvestedAmount ?? 0;
  const notStarted = invested <= 0;

  return (
    <PageScroll {...HOME_BODY} contentClassName="gap-6 py-6">
      <BorrowBanner invested={invested} threshold={CREDIT_UNLOCK_THRESHOLD} />

      <CreditUnlockCard
        invested={invested}
        threshold={CREDIT_UNLOCK_THRESHOLD}
      />

      <View className="w-full gap-2">
        <Text className="text-center font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
          4 min setup. Cancel anytime.
        </Text>
        <Button
          size="md"
          widthStyle="fill"
          onPress={() => {
            logEvent(ANALYTICS_EVENT_NAMES.BORROW_START_SIP, {
              is_first_sip: notStarted,
            });
            startNewSip();
          }}
        >
          {notStarted
            ? 'Start SIP · From ₹21/day'
            : 'Boost SIP · Unlock credit faster'}
        </Button>
      </View>
    </PageScroll>
  );
}
