import { useLocalSearchParams } from 'expo-router';
import { SlidersHorizontal } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, SectionList, Text, View } from 'react-native';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { IconButton } from '@/components/app/_shared';
import { FeedbackState } from '@/components/app/_shared/feedback-state';
import { TransactionFiltersDrawer } from '@/components/app/wealth/transactions/transaction-filters-drawer';
import { TransactionRow } from '@/components/app/wealth/transactions/transaction-row';
import { TransactionSectionHeader } from '@/components/app/wealth/transactions/transaction-section-header';
import { Button } from '@/components/ui-v2/button';
import { Card } from '@/components/ui-v2/card';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { Page, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack, useSubmitGuard } from '@/hooks/shared';
import { useWealthTransactions } from '@/hooks/wealth/transactions/useWealthTransactions';
import { errorCopy } from '@/lib/errors';
import { useHaptics } from '@/lib/haptics';
import { logApiError } from '@/lib/observability';
import { AppRoute, href, sipDetailsRoute } from '@/lib/routes';
import { startNewSip } from '@/lib/wealth/sip-navigation';

const FLOW = 'wealth_transactions';

function getRouteParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

function TransactionsHeader({
  totalCount,
  filteredCount,
  activeFilterCount,
}: {
  totalCount: number;
  filteredCount: number;
  activeFilterCount: number;
}) {
  const label =
    activeFilterCount > 0
      ? `${filteredCount} of ${totalCount} rows`
      : `${totalCount} movement${totalCount === 1 ? '' : 's'}`;

  return (
    <Card
      bg="card"
      border
      className="mb-space-8 rounded-small-card"
      contentClassName="gap-space-8 p-space-16"
    >
      <Text className="font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-primary">
        Wealth transactions
      </Text>
      <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
        <Numerals>{label}</Numerals> across SIP instalments and withdrawals.
      </Text>
      {activeFilterCount > 0 ? (
        <View className="self-start rounded-full bg-brand-tint-light px-space-12 py-1">
          <Text className="font-mulish-bold text-mobile-tertiary-text leading-[150%] text-brand-secondary">
            <Text className="font-mulish-bold">{activeFilterCount}</Text> active
            filter{activeFilterCount === 1 ? '' : 's'}
          </Text>
        </View>
      ) : null}
    </Card>
  );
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
    <View className="flex-1 items-center justify-center py-space-24">
      <Card
        align="center"
        bg="card"
        border
        className="rounded-small-card"
        contentClassName="gap-space-12 p-space-24"
      >
        <View className="size-12 items-center justify-center rounded-full bg-brand-tint-light">
          <NativeWindLucideIcon
            className="text-brand-secondary"
            icon={SlidersHorizontal}
            size={20}
          />
        </View>
        <Text className="font-mulish-bold text-center text-mobile-heading-2 leading-[130%] text-text-primary">
          {hasFilters ? 'No matching transactions' : 'No transactions yet'}
        </Text>
        <Text className="font-mulish text-center text-mobile-secondary-text leading-[150%] text-text-secondary">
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

function WealthTransactionsFlow() {
  const { fund, orderId } = useLocalSearchParams<{
    fund?: string | string[];
    orderId?: string | string[];
  }>();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const fromOrderId = getRouteParam(orderId);
  const transactions = useWealthTransactions(getRouteParam(fund), fromOrderId);
  const { success } = useHaptics();
  // Both entry points route through `wealthTransactionsRoute`, so the presence
  // of `orderId` is the signal: filtered to one SIP means it was opened from
  // that SIP's details page, unfiltered means it came from the dashboard.
  const { onBack } = useScreenBack(
    fromOrderId ? sipDetailsRoute(fromOrderId) : href(AppRoute.Home),
  );

  useEffect(() => {
    if (!transactions.error) return;
    logApiError(transactions.error, {
      api: 'wealth/transactions',
      flow: FLOW,
      screen: 'list',
      action: 'load',
    });
  }, [transactions.error]);

  const runRefetch = useCallback(async () => {
    try {
      await transactions.refetch({ throwOnError: true });
      // The pull itself gives no feedback — the buzz is what says it landed.
      success();
    } catch (error) {
      logApiError(error, {
        api: 'wealth/transactions',
        flow: FLOW,
        screen: 'list',
        action: 'retry',
      });
    }
  }, [success, transactions]);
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

  const startSip = (): void => {
    startNewSip();
  };

  return (
    <>
      <Page className="bg-bg-page" contentClassName="h-full" scrollable={false}>
        <PageHeader
          pageName="Transactions"
          leftContent={<IconButton variant="back" onPress={onBack} />}
          rightContent={
            <Pressable
              accessibilityLabel="Filter transactions"
              accessibilityRole="button"
              className="relative size-10 items-center justify-center rounded-full border border-border bg-bg-card"
              onPress={() => {
                logEvent(
                  ANALYTICS_EVENT_NAMES.WEALTH_TRANSACTIONS_FILTER_OPENED,
                  { has_active_filters: transactions.activeFilterCount > 0 },
                );
                setFiltersOpen(true);
              }}
            >
              <NativeWindLucideIcon
                className="text-text-primary"
                icon={SlidersHorizontal}
                size={18}
              />
              {transactions.activeFilterCount > 0 ? (
                <View className="absolute -right-1 -top-1 min-w-5 rounded-full bg-brand-accent px-1 py-0.5">
                  <Text className="font-mulish-bold text-center text-mobile-chip-text leading-[120%] text-brand-secondary">
                    {transactions.activeFilterCount}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          }
        />

        {transactions.isLoading ? (
          <View className="gap-space-8">
            {Array.from({ length: 6 }).map((_, index) => (
              <View
                key={index}
                className="h-20 w-full rounded-small-card bg-bg-elevated"
              />
            ))}
          </View>
        ) : transactions.isError && transactions.transactions.length === 0 ? (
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
        ) : (
          <SectionList
            className="w-full flex-1"
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 32 }}
            keyExtractor={(item, index) =>
              `${item.id}-${item.date}-${item.type}-${index}`
            }
            ListEmptyComponent={
              <EmptyTransactionsState
                hasFilters={transactions.activeFilterCount > 0}
                onResetFilters={transactions.resetFilters}
                onStartSip={startSip}
              />
            }
            ListHeaderComponent={
              <TransactionsHeader
                activeFilterCount={transactions.activeFilterCount}
                filteredCount={transactions.filteredTransactions.length}
                totalCount={transactions.transactions.length}
              />
            }
            refreshing={transactions.isRefetching}
            renderItem={({ item }) => (
              <View className="pb-space-8">
                <TransactionRow transaction={item} />
              </View>
            )}
            renderSectionHeader={({ section }) => (
              <TransactionSectionHeader
                count={section.transactionCount}
                title={section.title}
              />
            )}
            sections={transactions.sections}
            showsVerticalScrollIndicator={false}
            stickySectionHeadersEnabled={false}
            onRefresh={() => retry('refresh')}
          />
        )}
      </Page>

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

export default function WealthTransactionsScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="list">
      <WealthTransactionsFlow />
    </ErrorBoundary>
  );
}
