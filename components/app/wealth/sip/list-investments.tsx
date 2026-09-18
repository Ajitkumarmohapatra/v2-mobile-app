import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { FeedbackState } from '@/components/app/_shared';
import { type HomeSipItem } from '@/components/app/home/sip-basket-card';
import { SipSetupCard } from '@/components/app/home/sip-setup-card';
import { FilterSheet } from '@/components/app/wealth/sip/list/filter-sheet';
import { InvestmentCard } from '@/components/app/wealth/sip/list/investment-card';
import { KindPills } from '@/components/app/wealth/sip/list/kind-pills';
import { OverviewCard } from '@/components/app/wealth/sip/list/overview-card';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Numerals } from '@/components/ui-v2/numerals';
import { PageScroll } from '@/components/ui-v2/page';
import { useActivityScreen } from '@/hooks/home/useActivityScreen';
import { errorCopy } from '@/lib/errors';
import {
  countByKind,
  filterCards,
  sortCards,
  sortLabel,
  statusFilterLabel,
  statusOptions,
  type ActivityCard,
  type ActivityKindFilter,
  type ActivitySort,
  type ActivityStatusFilter,
} from '@/lib/home/activity-model';
import { AppRoute, href, sipDetailsRoute } from '@/lib/routes';
import { DISTRIBUTOR_FOOTER_LINE } from '@/lib/wealth/distributor';
import { startNewSip } from '@/lib/wealth/sip-navigation';
import { router } from 'expo-router';
import { FileText } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

function ListInvestmentsSkeleton() {
  return (
    <PageScroll keyboardAware={false} contentClassName="gap-3">
      <CardSkeleton height={11} />
      <CardSkeleton height={2} />
      <CardSkeleton height={7} />
      <CardSkeleton height={7} />
    </PageScroll>
  );
}

function SectionHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string | null;
}) {
  return (
    <View className="mt-1 w-full flex-row items-baseline gap-2 px-1">
      <Text
        className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary"
        numberOfLines={1}
      >
        <Numerals className="font-mulish-bold">{title}</Numerals>
      </Text>
      {subtitle ? (
        <Text
          className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary"
          numberOfLines={1}
        >
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

export function ListInvestments() {
  const activity = useActivityScreen();
  const [kind, setKind] = useState<ActivityKindFilter>('all');
  const [status, setStatus] = useState<ActivityStatusFilter>('all');
  const [sort, setSort] = useState<ActivitySort>('recent');
  const [filterOpen, setFilterOpen] = useState(false);

  const counts = useMemo(() => countByKind(activity.cards), [activity.cards]);
  const statuses = useMemo(
    () => statusOptions(activity.cards),
    [activity.cards],
  );
  // A state the list no longer holds (its last order moved on) falls back to
  // All rather than filtering everything out.
  const activeStatus = statuses.some((item) => item.key === status)
    ? status
    : 'all';
  const shown = useMemo(
    () => sortCards(filterCards(activity.cards, kind, activeStatus), sort),
    [activity.cards, kind, activeStatus, sort],
  );
  const filtered =
    kind !== 'all' || activeStatus !== 'all' || sort !== 'recent';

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

  const selectKind = (next: ActivityKindFilter): void => {
    logEvent(ANALYTICS_EVENT_NAMES.ACTIVITY_CADENCE_TAB_SELECTED, {
      cadence: next,
    });
    setKind(next);
  };

  const openCard = (card: ActivityCard): void => {
    logEvent(ANALYTICS_EVENT_NAMES.ACTIVITY_SIP_OPENED, {
      cadence: kind,
      status: card.status,
    });
    // This list is a screen of its own, so it is where Back belongs — not the
    // dashboard the page defaults to.
    router.push(
      sipDetailsRoute(card.id, { returnTo: href(AppRoute.WealthSipList) }),
    );
  };

  const resumeSetup = (item: HomeSipItem): void => {
    logEvent(ANALYTICS_EVENT_NAMES.ACTIVITY_SIP_RESUMED);
    item.setup?.onResume?.();
  };

  const startSip = (): void => {
    logEvent(ANALYTICS_EVENT_NAMES.ACTIVITY_START_SIP, { cadence: kind });
    startNewSip();
  };

  const clearFilters = (): void => {
    setKind('all');
    setStatus('all');
    setSort('recent');
  };

  const hasNoInvestments =
    activity.cards.length === 0 && activity.setups.length === 0;

  return (
    <>
      <PageScroll keyboardAware={false} contentClassName="gap-3">
        <OverviewCard model={activity.overview} />

        {activity.hasError ? (
          <View className="gap-2 rounded-xl bg-semantic-error-bg p-3">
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

        {activity.setups.length ? (
          <>
            <SectionHeading title={`Needs you · ${activity.setups.length}`} />
            {activity.setups.map((item) => (
              <SipSetupCard
                key={item.id}
                item={item}
                onAction={() => resumeSetup(item)}
                onPress={() => resumeSetup(item)}
              />
            ))}
          </>
        ) : null}

        {hasNoInvestments ? (
          <FeedbackState
            className="rounded-2xl bg-bg-card"
            actionLabel="Start a SIP"
            description="Start a SIP or invest once and it will show up here with its progress."
            icon={FileText}
            title="No investments yet"
            onAction={startSip}
          />
        ) : (
          <>
            <KindPills
              counts={counts}
              filtered={activeStatus !== 'all' || sort !== 'recent'}
              selected={kind}
              onOpenFilter={() => setFilterOpen(true)}
              onSelect={selectKind}
            />

            <SectionHeading
              subtitle={sortLabel(sort).toLowerCase()}
              title={`${statusFilterLabel(activeStatus)} · ${shown.length}`}
            />

            {shown.length ? (
              shown.map((card) => (
                <InvestmentCard
                  key={card.id}
                  card={card}
                  onPress={() => openCard(card)}
                />
              ))
            ) : (
              <View className="w-full rounded-2xl bg-bg-card p-4">
                <Text className="text-center font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
                  Nothing matches these filters.
                </Text>
              </View>
            )}
          </>
        )}

        <Text className="pt-2 text-center font-mulish text-mobile-chip-text leading-[150%] text-text-secondary">
          {DISTRIBUTOR_FOOTER_LINE}
        </Text>
      </PageScroll>

      <FilterSheet
        filtered={filtered}
        open={filterOpen}
        sort={sort}
        status={activeStatus}
        statuses={statuses}
        onClear={clearFilters}
        onClose={() => setFilterOpen(false)}
        onSort={setSort}
        onStatus={setStatus}
      />
    </>
  );
}
