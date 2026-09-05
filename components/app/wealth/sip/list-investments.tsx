import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { FeedbackState } from '@/components/app/_shared';
import { ActivityCadenceTabs } from '@/components/app/home/activity-cadence-tabs';
import { ActivityOtherInvestmentsCard } from '@/components/app/home/activity-other-investments-card';
import { ActivitySipCard } from '@/components/app/home/activity-sip-card';
import { ActivityStatusFilterDrawer } from '@/components/app/home/activity-status-filter-drawer';
import { ActivityTotalValueCard } from '@/components/app/home/activity-summary-cards';
import { type HomeSipItem } from '@/components/app/home/sip-basket-card';
import { SipSetupCard } from '@/components/app/home/sip-setup-card';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { PageScroll } from '@/components/ui-v2/page';
import { useActivityScreen } from '@/hooks/home/useActivityScreen';
import { errorCopy } from '@/lib/errors';
import {
  ACTIVITY_STATUS_LABEL,
  activityEmptyCopy,
  filterByStatus,
  type ActivityCadenceBucket,
  type ActivityCadenceKey,
  type ActivitySipItem as ActivitySip,
  type ActivityStatusFilter,
} from '@/lib/home/activity-model';
import { AppRoute, historyRoute, href, sipDetailsRoute } from '@/lib/routes';
import { startNewSip } from '@/lib/wealth/sip-navigation';
import { router } from 'expo-router';
import { FileText, SlidersHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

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

/**
 * The section heading, and the filter that narrows the section under it.
 *
 * The filter sits here rather than beside the tabs because it belongs to this
 * cadence: `other` has no filter at all, and moving it up would imply it
 * applied to a tab that does not offer it.
 */
function SectionHeading({
  title,
  count,
  trailing,
  filter,
  onOpenFilter,
}: {
  title: string;
  count: number;
  trailing?: string | null;
  filter?: ActivityStatusFilter;
  onOpenFilter?: () => void;
}) {
  return (
    <View className="w-full flex-row items-center justify-between gap-2">
      <View className="min-w-0 flex-1 flex-row items-baseline gap-2">
        <Text
          className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary"
          numberOfLines={1}
        >
          <Numerals className="font-mulish-bold">{`${title} · ${count}`}</Numerals>
        </Text>
        {trailing ? (
          <Text
            className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-highlighted-text"
            numberOfLines={1}
          >
            <Numerals>{trailing}</Numerals>
          </Text>
        ) : null}
      </View>

      {onOpenFilter ? (
        <Pressable
          accessibilityLabel={
            filter
              ? `Filter ${title}, showing ${ACTIVITY_STATUS_LABEL[filter].toLowerCase()} only`
              : `Filter ${title}`
          }
          accessibilityRole="button"
          className="size-9 items-center justify-center rounded-full border border-border bg-bg-card"
          onPress={onOpenFilter}
        >
          <NativeWindLucideIcon
            className={filter ? 'text-brand-secondary' : 'text-text-primary'}
            icon={SlidersHorizontal}
            size={16}
          />
          {filter ? (
            <View className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-brand-accent" />
          ) : null}
        </Pressable>
      ) : null}
    </View>
  );
}

function SectionEmptyState({
  bucket,
  filter,
  onClearFilter,
  onStartSip,
}: {
  bucket: ActivityCadenceBucket;
  filter: ActivityStatusFilter;
  onClearFilter: () => void;
  onStartSip: () => void;
}) {
  const copy = activityEmptyCopy(bucket, filter);
  const isFiltered = copy.causedByFilter;
  const canStart = !isFiltered && bucket.key !== 'other';
  // A one-time bucket asks for an investment, not for a schedule.
  const startLabel = bucket.key === 'one_time' ? 'Invest now' : 'Start a SIP';

  return (
    <FeedbackState
      className="rounded-xl bg-bg-card"
      actionLabel={
        isFiltered ? 'Clear filter' : canStart ? startLabel : undefined
      }
      description={copy.description}
      icon={isFiltered ? SlidersHorizontal : FileText}
      title={copy.title}
      onAction={isFiltered ? onClearFilter : canStart ? onStartSip : undefined}
    />
  );
}

/** Investment-order content rendered by `/wealth/sip/list`. */
export function ListInvestments() {
  const activity = useActivityScreen();
  // Null until the user picks: the screen then opens on a cadence that has SIPs
  // in it, rather than greeting a monthly-only investor with an empty Daily tab.
  const [cadence, setCadence] = useState<ActivityCadenceKey | null>(null);
  // Per cadence, because the filter reads as a property of the section it was
  // opened from: switching tabs should not silently carry a Cancelled-only view
  // into a section the user has not filtered.
  const [filters, setFilters] = useState<
    Partial<Record<ActivityCadenceKey, ActivityStatusFilter>>
  >({});
  const [filterOpen, setFilterOpen] = useState(false);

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

  // Daily, Monthly and One-time are always offered. `other` earns a fourth tab
  // only when the backend has actually sent a systematic order on a schedule
  // this app cannot name — drawing it empty would advertise a kind of SIP the
  // product does not offer, and hiding it outright would lose the order.
  const tabs = activity.cadences.filter(
    (bucket) => bucket.key !== 'other' || bucket.items.length > 0,
  );
  const bucket =
    (cadence ? tabs.find((tab) => tab.key === cadence) : null) ??
    tabs.find((tab) => tab.items.length > 0) ??
    tabs[0];
  const filter = bucket.filterable ? (filters[bucket.key] ?? null) : null;
  const items = filterByStatus(bucket.items, filter);

  const applyFilter = (next: ActivityStatusFilter): void => {
    logEvent(ANALYTICS_EVENT_NAMES.ACTIVITY_STATUS_FILTER_APPLIED, {
      cadence: bucket.key,
      status: next,
    });
    setFilters((current) => ({ ...current, [bucket.key]: next }));
  };

  const openSip = (item: ActivitySip): void => {
    logEvent(ANALYTICS_EVENT_NAMES.ACTIVITY_SIP_OPENED, {
      cadence: bucket.key,
      status: item.statusKey,
    });
    // This list is a screen of its own, so it is where Back belongs — not the
    // dashboard the page defaults to.
    router.push(
      sipDetailsRoute(item.id, { returnTo: href(AppRoute.WealthSipList) }),
    );
  };

  const startSip = (): void => {
    logEvent(ANALYTICS_EVENT_NAMES.ACTIVITY_START_SIP, { cadence: bucket.key });
    startNewSip();
  };

  return (
    <>
      <PageScroll keyboardAware={false} contentClassName="gap-4">
        <ActivityTotalValueCard
          model={activity.totalValue}
          savings={activity.savings}
        />
        {activity.hasError ? (
          <View className="gap-2 rounded-xl  bg-semantic-error-bg p-3">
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
              <SipSetupCard
                key={item.id}
                item={item}
                onPress={() => resumeSetup(item)}
              />
            ))}
          </View>
        ) : null}

        {activity.otherInvestment ? (
          <ActivityOtherInvestmentsCard investment={activity.otherInvestment} />
        ) : null}

        <ActivityCadenceTabs
          buckets={tabs}
          selected={bucket.key}
          onSelect={(next) => {
            logEvent(ANALYTICS_EVENT_NAMES.ACTIVITY_CADENCE_TAB_SELECTED, {
              cadence: next,
            });
            setCadence(next);
          }}
        />

        <View className="w-full gap-2">
          <SectionHeading
            count={items.length}
            filter={filter}
            title={bucket.sectionLabel}
            trailing={bucket.totalText}
            onOpenFilter={
              bucket.filterable
                ? () => {
                    logEvent(
                      ANALYTICS_EVENT_NAMES.ACTIVITY_STATUS_FILTER_OPENED,
                      { cadence: bucket.key, status: filter },
                    );
                    setFilterOpen(true);
                  }
                : undefined
            }
          />

          {items.length ? (
            items.map((item) => (
              <ActivitySipCard
                key={item.id}
                item={item}
                returns={activity.returnsFor(item)}
                onPress={() => openSip(item)}
              />
            ))
          ) : (
            <SectionEmptyState
              bucket={bucket}
              filter={filter}
              onClearFilter={() => applyFilter(null)}
              onStartSip={startSip}
            />
          )}
        </View>

        <Button
          icon={FileText}
          iconPosition="left"
          widthStyle="fill"
          onPress={() => {
            logEvent(ANALYTICS_EVENT_NAMES.ACTIVITY_TRANSACTIONS_OPENED, {
              cadence: bucket.key,
            });
            router.push(historyRoute());
          }}
        >
          View all transactions
        </Button>
      </PageScroll>

      <ActivityStatusFilterDrawer
        counts={bucket.counts}
        filter={filter}
        open={filterOpen && bucket.filterable}
        sectionLabel={bucket.sectionLabel}
        onApply={applyFilter}
        onClose={() => setFilterOpen(false)}
      />
    </>
  );
}
