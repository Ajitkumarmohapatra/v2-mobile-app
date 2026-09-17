import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { FeedbackState } from '@/components/app/_shared/feedback-state';
import { HOME_BODY } from '@/components/app/home/home-body';
import { TopSelection } from '@/components/app/wealth/sip/invest/create/top-selection';
import { TransactionFiltersDrawer } from '@/components/app/wealth/transactions/transaction-filters-drawer';
import { TransactionRow } from '@/components/app/wealth/transactions/transaction-row';
import { TransactionSectionHeader } from '@/components/app/wealth/transactions/transaction-section-header';
import { Button } from '@/components/ui-v2/button';
import { Card } from '@/components/ui-v2/card';
import { LoadingSpinner } from '@/components/ui-v2/loading-spinner';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { PageScroll } from '@/components/ui-v2/page';
import { useSubmitGuard } from '@/hooks/shared';
import {
  buildVisibleTransactionHistoryItems,
  getExpandedMonthKeys,
  type TransactionMonthExpansion,
  useWealthTransactions,
} from '@/hooks/wealth/transactions/useWealthTransactions';
import { errorCopy } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import { transactionDetailsRoute } from '@/lib/routes';
import { stablePayloadKey } from '@/lib/utils/stable-payload-key';
import { startNewSip } from '@/lib/wealth/sip-navigation';
import { getTransactionIdentity } from '@/lib/wealth/transaction-identity';
import { router, useLocalSearchParams } from 'expo-router';
import { SlidersHorizontal } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';

const FLOW = 'wealth_transactions';
type HistoryCategory = 'investments' | 'borrowing';

const HISTORY_CATEGORIES = [
  { value: 'investments' as const, label: 'Invest' },
  { value: 'borrowing' as const, label: 'Borrow' },
];

function getRouteParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

function EmptyTransactionsState({
  hasFilters,
  onResetFilters,
  onStartSip,
}: {
  hasFilters: boolean;
  onResetFilters: () => void;
  onStartSip: () => void;
}) {
  return (
    <View className="flex-1 items-center justify-center py-6">
      <Card
        align="center"
        bg="card"
        border
        className=" rounded-xl "
        contentClassName="gap-3 p-6"
      >
        <View className="size-12 items-center justify-center rounded-full bg-brand-tint-light">
          <NativeWindLucideIcon
            className="text-brand-secondary"
            icon={SlidersHorizontal}
            size={20}
          />
        </View>
        <Text className="text-center font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary">
          {hasFilters ? 'No matching transactions' : 'No transactions yet'}
        </Text>
        <Text className="text-center font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
          {hasFilters
            ? 'Clear the current filters to return to your full wealth transactions.'
            : 'Start a SIP and each successful instalment will appear here.'}
        </Text>
        <Button
          size="lg"
          variant={hasFilters ? 'outline' : 'default'}
          widthStyle="fill"
          onPress={hasFilters ? onResetFilters : onStartSip}
        >
          {hasFilters ? 'Reset filters' : 'Start a SIP'}
        </Button>
      </Card>
    </View>
  );
}

function LoadingMoreFooter() {
  return (
    <View className="w-full items-center py-4">
      <LoadingSpinner
        accessibilityLabel="Loading more transactions"
        size={28}
      />
    </View>
  );
}

function LoadMoreErrorFooter({ onRetry }: { onRetry: () => void }) {
  return (
    <View className="w-full items-center gap-3 py-4">
      <Text className="text-center font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
        Couldn’t load older transactions.
      </Text>
      <Button size="sm" variant="outline" onPress={onRetry}>
        Try again
      </Button>
    </View>
  );
}

function HistoryHeader({
  activeFilterCount,
  filtersVisible,
  onOpenFilters,
}: {
  activeFilterCount: number;
  filtersVisible: boolean;
  onOpenFilters: () => void;
}) {
  return (
    <View className="w-full flex-row items-center justify-between gap-4 py-2">
      <Text className="font-mulish-bold text-mobile-heading-1 leading-[130%] text-text-primary">
        History
      </Text>
      {filtersVisible ? (
        <Pressable
          accessibilityLabel="Filter history"
          accessibilityRole="button"
          className="relative size-10 items-center justify-center rounded-full border border-border bg-bg-card"
          onPress={onOpenFilters}
        >
          <NativeWindLucideIcon
            className="text-text-primary"
            icon={SlidersHorizontal}
            size={18}
          />
          {activeFilterCount > 0 ? (
            <View className="absolute -right-1 -top-1 min-w-5 rounded-full bg-brand-accent px-1 py-0.5">
              <Text className="text-center font-mulish-bold text-mobile-chip-text leading-[120%] text-brand-secondary">
                {activeFilterCount}
              </Text>
            </View>
          ) : null}
        </Pressable>
      ) : (
        <View className="size-10" />
      )}
    </View>
  );
}

function HistoryControls({
  category,
  activeFilterCount,
  onCategoryChange,
  onOpenFilters,
}: {
  category: HistoryCategory;
  activeFilterCount: number;
  onCategoryChange: (category: HistoryCategory) => void;
  onOpenFilters: () => void;
}) {
  return (
    <View className="gap-3 pb-2">
      <HistoryHeader
        activeFilterCount={activeFilterCount}
        filtersVisible={category === 'investments'}
        onOpenFilters={onOpenFilters}
      />
      <TopSelection
        className="h-12 flex-none"
        options={HISTORY_CATEGORIES}
        value={category}
        onValueChange={onCategoryChange}
      />
    </View>
  );
}

/** The History state of Home, the app's only transactions surface. */
export function HistoryHome() {
  const { orderId, type, status, from, to } = useLocalSearchParams<{
    orderId?: string | string[];
    type?: string | string[];
    status?: string | string[];
    from?: string | string[];
    to?: string | string[];
  }>();
  const [category, setCategory] = useState<HistoryCategory>('investments');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [monthExpansion, setMonthExpansion] =
    useState<TransactionMonthExpansion | null>(null);
  const transactions = useWealthTransactions({
    orderId: getRouteParam(orderId),
    type: getRouteParam(type),
    status: getRouteParam(status),
    from: getRouteParam(from),
    to: getRouteParam(to),
  });

  const expansionScope = useMemo(
    () => stablePayloadKey(transactions.filters),
    [transactions.filters],
  );
  const visibleExpandedMonthKeys = useMemo(
    () =>
      getExpandedMonthKeys(
        transactions.sections,
        monthExpansion,
        expansionScope,
      ),
    [expansionScope, monthExpansion, transactions.sections],
  );
  const historyItems = useMemo(
    () =>
      buildVisibleTransactionHistoryItems(
        transactions.sections,
        visibleExpandedMonthKeys,
      ),
    [transactions.sections, visibleExpandedMonthKeys],
  );

  const toggleMonth = useCallback(
    (monthKey: string): void => {
      setMonthExpansion((current) => {
        const next = new Set(
          getExpandedMonthKeys(transactions.sections, current, expansionScope),
        );
        if (next.has(monthKey)) next.delete(monthKey);
        else next.add(monthKey);
        return { scope: expansionScope, monthKeys: next };
      });
    },
    [expansionScope, transactions.sections],
  );

  useEffect(() => {
    if (!transactions.error) return;
    logApiError(transactions.error, {
      api: 'wealth/transactions',
      flow: FLOW,
      screen: 'history',
      action: 'load',
    });
  }, [transactions.error]);

  const runRefetch = useCallback(async () => {
    try {
      await transactions.refetch({ throwOnError: true });
    } catch (error) {
      logApiError(error, {
        api: 'wealth/transactions',
        flow: FLOW,
        screen: 'history',
        action: 'retry',
      });
    }
  }, [transactions]);
  const guardedRefetch = useSubmitGuard(runRefetch);

  const retry = useCallback(
    (source: 'retry' | 'refresh') => {
      logEvent(
        source === 'retry'
          ? ANALYTICS_EVENT_NAMES.WEALTH_TRANSACTIONS_RETRY
          : ANALYTICS_EVENT_NAMES.WEALTH_TRANSACTIONS_REFRESH,
        { has_cached_rows: transactions.transactions.length > 0 },
      );
      void guardedRefetch();
    },
    [guardedRefetch, transactions.transactions.length],
  );

  const openTransaction = useCallback((transactionId: string): void => {
    router.push(transactionDetailsRoute(transactionId));
  }, []);

  const openFilters = (): void => {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_TRANSACTIONS_FILTER_OPENED, {
      has_active_filters: transactions.activeFilterCount > 0,
    });
    setFiltersOpen(true);
  };

  const loadMore = (): void => {
    if (!transactions.hasNextPage || transactions.isFetching) return;
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_TRANSACTIONS_LOAD_MORE, {
      loaded_rows: transactions.transactions.length,
      total_rows: transactions.total,
      filters_active: transactions.activeFilterCount > 0,
    });
    transactions.fetchNextPage();
  };

  const loadMoreOnEndReached = (): void => {
    if (!transactions.isFetchNextPageError) loadMore();
  };

  const listFooter = transactions.isFetchingNextPage ? (
    <LoadingMoreFooter />
  ) : transactions.isFetchNextPageError ? (
    <LoadMoreErrorFooter onRetry={loadMore} />
  ) : null;

  const filterPagesPending =
    transactions.activeFilterCount > 0 && transactions.hasNextPage;

  const changeCategory = (next: HistoryCategory): void => {
    setCategory(next);
    if (next === 'borrowing') setFiltersOpen(false);
  };

  return (
    <>
      {category === 'borrowing' ? (
        <PageScroll {...HOME_BODY} contentClassName="gap-4">
          <HistoryControls
            activeFilterCount={transactions.activeFilterCount}
            category={category}
            onCategoryChange={changeCategory}
            onOpenFilters={openFilters}
          />
          <View className="flex-1 justify-center">
            <FeedbackState title="No transactions here" />
          </View>
        </PageScroll>
      ) : transactions.isLoading ? (
        <PageScroll {...HOME_BODY} contentClassName="gap-4">
          <HistoryControls
            activeFilterCount={transactions.activeFilterCount}
            category={category}
            onCategoryChange={changeCategory}
            onOpenFilters={openFilters}
          />
          <View className="gap-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <View
                key={index}
                className="h-20 w-full  rounded-xl bg-bg-elevated"
              />
            ))}
          </View>
        </PageScroll>
      ) : transactions.isError && transactions.transactions.length === 0 ? (
        <PageScroll {...HOME_BODY} contentClassName="gap-4">
          <HistoryControls
            activeFilterCount={transactions.activeFilterCount}
            category={category}
            onCategoryChange={changeCategory}
            onOpenFilters={openFilters}
          />
          <View className="flex-1 justify-center">
            <FeedbackState
              actionLabel="Retry"
              description={errorCopy(transactions.error, {
                api: 'wealth/transactions',
                fallback: 'Check your connection and try again.',
              })}
              loading={transactions.isRefetching}
              title="Could not load transactions"
              onAction={() => retry('retry')}
            />
          </View>
        </PageScroll>
      ) : (
        <FlatList
          className="w-full flex-1"
          contentContainerClassName="grow gap-3 px-4 pb-bottom-nav"
          data={historyItems}
          keyExtractor={(item) => item.key}
          ListEmptyComponent={
            filterPagesPending ? null : (
              <EmptyTransactionsState
                hasFilters={transactions.activeFilterCount > 0}
                onResetFilters={transactions.resetFilters}
                onStartSip={startNewSip}
              />
            )
          }
          ListFooterComponent={listFooter}
          ListHeaderComponent={
            <HistoryControls
              activeFilterCount={transactions.activeFilterCount}
              category={category}
              onCategoryChange={changeCategory}
              onOpenFilters={openFilters}
            />
          }
          refreshing={transactions.isRefreshing}
          renderItem={({ item }) => (
            <View className="w-full overflow-hidden rounded-small-card border-[1.5px] border-border bg-bg-card">
              <TransactionSectionHeader
                expanded={item.expanded}
                title={item.section.title}
                totalMovement={item.section.totalMovement}
                transactionCount={item.section.transactionCount}
                onToggle={() => toggleMonth(item.section.monthKey)}
              />
              {item.expanded
                ? item.section.data.map((transaction, index) => (
                    <TransactionRow
                      key={`${getTransactionIdentity(transaction)}:${index}`}
                      showDivider={index < item.section.data.length - 1}
                      transaction={transaction}
                      onPress={
                        transaction.id
                          ? () => openTransaction(transaction.id)
                          : undefined
                      }
                    />
                  ))
                : null}
            </View>
          )}
          showsVerticalScrollIndicator={false}
          onEndReached={loadMoreOnEndReached}
          onEndReachedThreshold={0.5}
          onRefresh={() => retry('refresh')}
        />
      )}

      <TransactionFiltersDrawer
        filters={transactions.filters}
        fundOptions={transactions.fundOptions}
        open={filtersOpen}
        orderOptions={transactions.orderOptions}
        onApply={transactions.setFilters}
        onClose={() => setFiltersOpen(false)}
      />
    </>
  );
}
