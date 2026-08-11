import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { FeedbackState } from '@/components/app/_shared';
import { ActivitySipCard } from '@/components/app/home/activity-sip-card';
import { ActivityStatusTabs } from '@/components/app/home/activity-status-tabs';
import {
  ActivityMonthlySavingsCard,
  ActivityTotalValueCard,
} from '@/components/app/home/activity-summary-cards';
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
import { activityTransactionsRoute, sipDetailsRoute } from '@/lib/routes';
import { startNewSip } from '@/lib/wealth/sip-navigation';
import { router } from 'expo-router';
import { Receipt } from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';

function ListInvestmentsSkeleton() {
  return (
    <PageScroll keyboardAware={false} contentClassName="gap-4">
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
      actionLabel={status === 'active' ? 'Start a SIP' : undefined}
      description={copy.description}
      icon={Receipt}
      title={copy.title}
      onAction={status === 'active' ? onStartSip : undefined}
    />
  );
}

/** Investment-order content rendered by `/wealth/sip/list`. */
export function ListInvestments() {
  const activity = useActivityScreen();
  const [status, setStatus] = useState<ActivityStatusKey>('active');

  const openSip = (item: ActivitySip): void => {
    logEvent(ANALYTICS_EVENT_NAMES.ACTIVITY_SIP_OPENED, { status });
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

  if (activity.loading) return <ListInvestmentsSkeleton />;

  if (activity.fatalError) {
    return (
      <PageScroll keyboardAware={false}>
        <FeedbackState
          actionLabel="Retry"
          description={errorCopy(activity.error, {
            api: 'wealth/investment-order',
            fallback: 'Check your connection and try again.',
          })}
          loading={activity.refreshing}
          title="Investments unavailable"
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
    <PageScroll keyboardAware={false} contentClassName="gap-4">
      <ActivityTotalValueCard model={activity.totalValue} />
      <ActivityMonthlySavingsCard savings={activity.savings} />

      {activity.hasError ? (
        <View className="gap-2 rounded-small-card bg-semantic-error-bg p-3">
          <Text className="text-mobile-body-text leading-[150%] text-semantic-error">
            Some of your investments couldn&apos;t be refreshed.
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

      {activity.needsAttention.length ? (
        <View className="w-full gap-2">
          <SectionHeading
            count={activity.needsAttention.length}
            title="Needs attention"
          />
          {activity.needsAttention.map((item) => (
            <SipBasketCard
              key={item.id}
              className="rounded-small-card"
              item={item}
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
          router.push(activityTransactionsRoute());
        }}
      >
        View all transactions
      </Button>
    </PageScroll>
  );
}
