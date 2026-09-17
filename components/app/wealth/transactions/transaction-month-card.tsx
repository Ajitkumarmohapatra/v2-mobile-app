import { useTransactionMonthQuery } from '@/api/queries/wealth/useWealthQueries';
import { TransactionRow } from '@/components/app/wealth/transactions/transaction-row';
import { TransactionSectionHeader } from '@/components/app/wealth/transactions/transaction-section-header';
import { Button } from '@/components/ui-v2/button';
import { Shimmer } from '@/components/ui-v2/skeleton';
import type { WealthTransactionSection } from '@/hooks/wealth/transactions/useWealthTransactions';
import { logApiError } from '@/lib/observability';
import { sumTransactionMovement } from '@/lib/wealth/transaction-display';
import { getTransactionIdentity } from '@/lib/wealth/transaction-identity';
import {
  loadedTransactions,
  loadedTransactionsTotal,
} from '@/lib/wealth/transaction-pages';
import { memo, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

const ROWS_PER_PAGE = 20;
const SKELETON_ROWS = 3;

function TransactionRowSkeleton({ showDivider }: { showDivider: boolean }) {
  return (
    <View className="relative w-full flex-row items-center gap-2 px-4 py-4">
      <Shimmer height={40} radius={20} width={40} />
      <View className="flex-1 gap-1.5">
        <Shimmer className="w-full" height={14} radius={6} widthRatio={0.6} />
        <Shimmer className="w-full" height={12} radius={6} widthRatio={0.4} />
      </View>
      <Shimmer height={14} radius={6} width={72} />
      {showDivider ? (
        <View className="absolute inset-x-4 bottom-0 h-px bg-border-subtle" />
      ) : null}
    </View>
  );
}

function MonthLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <View className="w-full items-center gap-3 px-4 pb-4 pt-3">
      <Text className="text-center font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
        Couldn’t load this month’s transactions.
      </Text>
      <Button size="sm" variant="outline" onPress={onRetry}>
        Try again
      </Button>
    </View>
  );
}

export interface TransactionMonthCardProps {
  section: WealthTransactionSection;
  expanded: boolean;
  fetchesOwnRows: boolean;
  onToggle: (monthKey: string) => void;
  onOpenTransaction: (transactionId: string) => void;
}

export const TransactionMonthCard = memo(function TransactionMonthCard({
  section,
  expanded,
  fetchesOwnRows,
  onToggle,
  onOpenTransaction,
}: TransactionMonthCardProps) {
  const needsMonthRows =
    fetchesOwnRows && section.data.length < section.transactionCount;
  const monthQuery = useTransactionMonthQuery(section.monthKey, {
    enabled: expanded && needsMonthRows,
  });
  const monthRows = useMemo(
    () => loadedTransactions(monthQuery.data),
    [monthQuery.data],
  );
  const [visibleCount, setVisibleCount] = useState(ROWS_PER_PAGE);

  useEffect(() => {
    if (!monthQuery.error) return;
    logApiError(monthQuery.error, {
      api: 'wealth/transactions',
      flow: 'wealth_transactions',
      screen: 'history',
      action: 'load_month',
    });
  }, [monthQuery.error]);

  const rowsFromMonthQuery = needsMonthRows && monthQuery.data !== undefined;
  const rows = rowsFromMonthQuery ? monthRows : section.data;
  const visibleRows = rows.slice(0, visibleCount);
  const hasHiddenRows = rows.length > visibleCount;
  const canFetchMore = needsMonthRows && monthQuery.hasNextPage;
  const loadingFirstPage = needsMonthRows && monthQuery.isLoading;

  const transactionCount = rowsFromMonthQuery
    ? (loadedTransactionsTotal(monthQuery.data) ?? section.transactionCount)
    : section.transactionCount;
  const totalMovement = rowsFromMonthQuery
    ? monthQuery.hasNextPage
      ? null
      : sumTransactionMovement(monthRows)
    : section.totalMovement;

  const fetchNextMonthPage = (): void => {
    if (monthQuery.isFetching) return;
    void monthQuery.fetchNextPage({ cancelRefetch: false });
  };

  const showMore = (): void => {
    setVisibleCount((count) => count + ROWS_PER_PAGE);
    if (!hasHiddenRows && canFetchMore) fetchNextMonthPage();
  };

  const skeletonCount = Math.min(
    SKELETON_ROWS,
    Math.max(1, transactionCount - visibleRows.length),
  );

  function renderFooter(): ReactNode {
    if (loadingFirstPage || monthQuery.isFetchingNextPage) {
      return Array.from({ length: skeletonCount }, (_, index) => (
        <TransactionRowSkeleton
          key={index}
          showDivider={index < skeletonCount - 1}
        />
      ));
    }
    if (needsMonthRows && monthQuery.isError && !monthQuery.data) {
      return <MonthLoadError onRetry={() => void monthQuery.refetch()} />;
    }
    if (rowsFromMonthQuery && monthQuery.isFetchNextPageError) {
      return <MonthLoadError onRetry={fetchNextMonthPage} />;
    }
    if (!hasHiddenRows && !canFetchMore) return null;
    return (
      <Button size="sm" variant="link" widthStyle="fill" onPress={showMore}>
        Show more
      </Button>
    );
  }

  const footer = expanded ? renderFooter() : null;

  return (
    <View className="w-full overflow-hidden rounded-small-card border-[1.5px] border-border bg-bg-card">
      <TransactionSectionHeader
        expanded={expanded}
        title={section.title}
        totalMovement={totalMovement}
        transactionCount={transactionCount}
        onToggle={() => onToggle(section.monthKey)}
      />
      {expanded ? (
        <View>
          {visibleRows.map((transaction, index) => (
            <TransactionRow
              key={`${getTransactionIdentity(transaction)}:${index}`}
              showDivider={index < visibleRows.length - 1 || footer !== null}
              transaction={transaction}
              onPress={
                transaction.id
                  ? () => onOpenTransaction(transaction.id)
                  : undefined
              }
            />
          ))}
          {footer}
        </View>
      ) : null}
    </View>
  );
});
