import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { FeedbackState } from '@/components/app/_shared';
import { ActivitySipCard } from '@/components/app/home/activity-sip-card';
import { ActivityStatusTabs } from '@/components/app/home/activity-status-tabs';
import {
  ActivityMonthlySavingsCard,
  ActivityTotalValueCard,
} from '@/components/app/home/activity-summary-cards';
import { HOME_BODY } from '@/components/app/home/home-body';
import {
  SipBasketCard,
  type HomeSipItem,
} from '@/components/app/home/sip-basket-card';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Numerals } from '@/components/ui-v2/numerals';
import { PageScroll } from '@/components/ui-v2/page';
import { useActivityScreen } from '@/hooks/home/useActivityScreen';
import { errorCopy } from '@/lib/errors';
import {
  ACTIVITY_EMPTY_COPY,
  type ActivitySipItem as ActivitySip,
  type ActivityStatusKey,
} from '@/lib/home/activity-model';
import { sipDetailsRoute, wealthTransactionsRoute } from '@/lib/routes';
import { startNewSip } from '@/lib/wealth/sip-navigation';
import { router } from 'expo-router';
import { Receipt } from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';

function ActivitySkeleton() {
  return (
    <PageScroll {...HOME_BODY} contentClassName="gap-4">
      <CardSkeleton height={7} />
      <CardSkeleton height={10} />
      <CardSkeleton height={3} />
      <CardSkeleton height={9} />
    </PageScroll>
  );
}

function SectionHeading({
  title,
  count,
  trailing,
}: {
  title: string;
  count: number;
  trailing?: string;
}) {
  return (
    <View className="w-full flex-row items-baseline justify-between gap-2">
      <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        <Numerals className="font-mulish-bold">{`${title} · ${count}`}</Numerals>
      </Text>
      {trailing ? (
        <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-highlighted-text">
          <Numerals>{trailing}</Numerals>
        </Text>
      ) : null}
    </View>
  );
}

function EmptyBucket({
  status,
  onStartSip,
}: {
  status: ActivityStatusKey;
  onStartSip: () => void;
}) {
  const copy = ACTIVITY_EMPTY_COPY[status];
  return (
    <FeedbackState
      // Only the Active bucket has a way forward. Offering "Start a SIP" under
      // "Nothing cancelled" would answer a question the user did not ask.
      actionLabel={status === 'active' ? 'Start a SIP' : undefined}
      description={copy.description}
      icon={Receipt}
      title={copy.title}
      onAction={status === 'active' ? onStartSip : undefined}
    />
  );
}

/** The Activity state of the home shell — `/?tab=activity`. */
export function ActivityHome() {
  const activity = useActivityScreen();
  const [status, setStatus] = useState<ActivityStatusKey>('active');

  const openSip = (item: ActivitySip): void => {
    logEvent(ANALYTICS_EVENT_NAMES.ACTIVITY_SIP_OPENED, { status });
    // Only the order id travels — the detail screen resolves the fund itself,
    // so a stale name from this list can never become its title.
    router.push(sipDetailsRoute(item.id));
  };

  const startSip = (): void => {
    logEvent(ANALYTICS_EVENT_NAMES.ACTIVITY_START_SIP, { status });
    startNewSip();
  };

  const resumeSetup = (item: HomeSipItem): void => {
    logEvent(ANALYTICS_EVENT_NAMES.ACTIVITY_SIP_RESUMED);
    item.setup?.onResume?.();
  };

  if (activity.loading) return <ActivitySkeleton />;

  // A dead Activity section takes over this section and nothing more: the
  // shell's header and tabs stay up, so Invest and Borrow remain reachable.
  if (activity.fatalError) {
    return (
      <PageScroll {...HOME_BODY}>
        <FeedbackState
          actionLabel="Retry"
          description={errorCopy(activity.error, {
            api: 'wealth/investment-order',
            fallback: 'Check your connection and try again.',
          })}
          loading={activity.refreshing}
          title="Activity unavailable"
          onAction={() => {
            logEvent(ANALYTICS_EVENT_NAMES.ACTIVITY_RETRY, {
              is_terminal: true,
            });
            void activity.retry();
          }}
        />
      </PageScroll>
    );
  }

  const bucket = activity.buckets[status];

  return (
    <PageScroll {...HOME_BODY} contentClassName="gap-4">
      <ActivityTotalValueCard model={activity.totalValue} />
      <ActivityMonthlySavingsCard savings={activity.savings} />

      {activity.hasError ? (
        <View className="gap-2 rounded-small-card bg-semantic-error-bg p-3">
          <Text className="text-mobile-body-text leading-[150%] text-semantic-error">
            Some of your activity couldn&apos;t be refreshed.
          </Text>
          <Button
            status={activity.refreshing ? 'loading' : 'default'}
            onPress={() => {
              logEvent(ANALYTICS_EVENT_NAMES.ACTIVITY_RETRY, {
                is_terminal: false,
              });
              void activity.retry();
            }}
          >
            Retry
          </Button>
        </View>
      ) : null}

      {/*
        Unfinished setups and failed orders sit above the tabs, not inside one.
        They are not history to browse — each one is waiting on the user, and
        burying them behind a tab is how they get forgotten.
      */}
      {activity.needsAttention.length ? (
        <View className="w-full gap-2">
          <SectionHeading
            count={activity.needsAttention.length}
            title="Needs attention"
          />
          {activity.needsAttention.map((item) => (
            <SipBasketCard
              key={item.id}
              className="rounded-small-card border-[0.5px] border-brand-secondary"
              item={item}
              showChevron
              onPress={() => resumeSetup(item)}
            />
          ))}
        </View>
      ) : null}

      <ActivityStatusTabs
        counts={activity.counts}
        selected={status}
        onSelect={(next) => {
          logEvent(ANALYTICS_EVENT_NAMES.ACTIVITY_STATUS_TAB_SELECTED, {
            status: next,
          });
          setStatus(next);
        }}
      />

      {bucket.items.length ? (
        <View className="w-full gap-6">
          {bucket.groups.map((group) => (
            <View key={group.cadence} className="w-full gap-2">
              <SectionHeading
                count={group.items.length}
                title={group.label}
                trailing={group.totalText}
              />
              {group.items.map((item) => (
                <ActivitySipCard
                  key={item.id}
                  item={item}
                  returns={activity.returnsFor(item)}
                  onPress={() => openSip(item)}
                />
              ))}
            </View>
          ))}

          {/*
            An order whose frequency is neither daily nor monthly still belongs
            to the user. Listing it under its own heading beats letting it fall
            between the two groups and disappear.
          */}
          {bucket.ungrouped.length ? (
            <View className="w-full gap-2">
              <SectionHeading count={bucket.ungrouped.length} title="Other" />
              {bucket.ungrouped.map((item) => (
                <ActivitySipCard
                  key={item.id}
                  item={item}
                  returns={activity.returnsFor(item)}
                  onPress={() => openSip(item)}
                />
              ))}
            </View>
          ) : null}
        </View>
      ) : (
        <EmptyBucket status={status} onStartSip={startSip} />
      )}

      <Button
        icon={Receipt}
        iconPosition="left"
        widthStyle="fill"
        onPress={() => {
          logEvent(ANALYTICS_EVENT_NAMES.ACTIVITY_TRANSACTIONS_OPENED, {
            status,
          });
          router.push(wealthTransactionsRoute());
        }}
      >
        View all transactions
      </Button>
    </PageScroll>
  );
}
