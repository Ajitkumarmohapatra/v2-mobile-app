import { useTransactionDetailQuery } from '@/api/queries/wealth/useWealthQueries';
import type {
  InvestmentOrderListItem,
  RecentWithdrawal,
  WithdrawalDetailPart,
} from '@/api/types/wealth';
import { LabelValueRow } from '@/components/app/wealth/withdraw/label-value-row';
import { RetryNotice } from '@/components/app/wealth/withdraw/retry-notice';
import { Badge } from '@/components/ui-v2/badge';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Drawer } from '@/components/ui-v2/drawer';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { useSubmitGuard } from '@/hooks/shared';
import { homeRoute, transactionDetailsRoute } from '@/lib/routes';
import { growDate } from '@/lib/wealth/grow-dashboard-model';
import {
  formatTransactionAmount,
  toneChipClass,
  toneTextClass,
} from '@/lib/wealth/transaction-display';
import {
  isPendingWithdrawalPhase,
  sumRupees,
  withdrawalSourceLabel,
  withdrawalStripCopy,
} from '@/lib/wealth/withdrawal';
import {
  folioPartKey,
  withdrawalPartPresentation,
} from '@/lib/wealth/withdrawal-detail';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useRef } from 'react';
import { Pressable, Text, View } from 'react-native';

function earliestExpectedPayoutDate(
  withdrawals: readonly RecentWithdrawal[],
): string | undefined {
  return withdrawals
    .map((withdrawal) =>
      withdrawal.isLate ? withdrawal.latestBy : withdrawal.usuallyPaidOutBy,
    )
    .filter(Boolean)
    .sort()[0];
}

function FolioPartStatus({
  part,
  tradeDate,
}: {
  part: WithdrawalDetailPart;
  tradeDate: string;
}) {
  const presentation = withdrawalPartPresentation(part, tradeDate);
  const partAmount =
    part.amount == null ? null : (
      <Numerals className="font-mulish-bold">
        {formatTransactionAmount(part.amount)}
      </Numerals>
    );
  return (
    <View className="gap-2 border-t border-border-subtle pt-3">
      <LabelValueRow
        label={`Folio ${part.folioNumber ?? 'unavailable'}`}
        value={partAmount}
        className="gap-2"
        labelClassName="text-mobile-secondary-text"
      />
      <Badge
        variant="custom"
        size="sm"
        className={toneChipClass(presentation.tone)}
        textClassName={toneTextClass(presentation.tone)}
      >
        {presentation.title}
      </Badge>
    </View>
  );
}

function WithdrawalRequestCard({
  withdrawal,
  orders,
  isDrawerOpen,
  onPress,
}: {
  withdrawal: RecentWithdrawal;
  orders: readonly InvestmentOrderListItem[];
  isDrawerOpen: boolean;
  onPress: () => void;
}) {
  const detailQuery = useTransactionDetailQuery(withdrawal.id, {
    enabled: isDrawerOpen,
  });
  const handleRetryPress = useSubmitGuard(async () => {
    await detailQuery.refetch();
  });
  const sourceLabel = withdrawalSourceLabel(
    withdrawal.investmentOrderId,
    orders.find((order) => order.id === withdrawal.investmentOrderId),
  );
  const amountLabel = formatTransactionAmount(withdrawal.amount);
  const statusLabel = withdrawalStripCopy(withdrawal).subtitle;
  const parts = detailQuery.data?.parts ?? [];
  const hasNoPartDetails =
    !detailQuery.isPending && !detailQuery.isError && parts.length === 0;

  return (
    <View className="gap-3 rounded-large-card border border-border bg-bg-card p-4">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View ${amountLabel} withdrawal from ${sourceLabel}`}
        onPress={onPress}
        className="flex-row items-center gap-3 active:opacity-70"
      >
        <View className="min-w-0 flex-1 gap-1">
          <Text className="font-mulish-bold text-mobile-heading-3 text-text-primary">
            <Numerals className="font-mulish-bold">{amountLabel}</Numerals>
          </Text>
          <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
            <Numerals>{sourceLabel}</Numerals>
          </Text>
          {statusLabel ? (
            <Text className="font-mulish text-mobile-tertiary-text text-text-secondary">
              {statusLabel}
            </Text>
          ) : null}
        </View>
        <NativeWindLucideIcon
          icon={ChevronRight}
          size={18}
          className="text-brand-secondary"
        />
      </Pressable>
      {detailQuery.isPending ? <CardSkeleton height={4} /> : null}
      {parts.map((part, index) => (
        <FolioPartStatus
          key={folioPartKey(part, index)}
          part={part}
          tradeDate={withdrawal.tradeDate}
        />
      ))}
      {detailQuery.isError ? (
        <RetryNotice
          message="Could not refresh folio orders. You can still open the withdrawal status."
          isRetrying={detailQuery.isRefetching}
          onRetry={() => void handleRetryPress()}
        />
      ) : null}
      {hasNoPartDetails ? (
        <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
          Folio details are not available yet.
        </Text>
      ) : null}
    </View>
  );
}

export function WithdrawalDrawer({
  open,
  onClose,
  withdrawals,
  orders,
}: {
  open: boolean;
  onClose: () => void;
  withdrawals: readonly RecentWithdrawal[];
  orders: readonly InvestmentOrderListItem[];
}) {
  const withdrawalIdToOpenRef = useRef<string | null>(null);
  const pendingWithdrawals = withdrawals.filter((withdrawal) =>
    isPendingWithdrawalPhase(withdrawal.phase),
  );
  const areAllWithdrawalsPending =
    pendingWithdrawals.length === withdrawals.length;
  const drawerTitle = areAllWithdrawalsPending
    ? 'Withdrawals in progress'
    : 'Your withdrawals';
  const totalAmountLabel = formatTransactionAmount(
    sumRupees(withdrawals.map((withdrawal) => withdrawal.amount)),
  );
  const expectedPayoutLabel = growDate(
    earliestExpectedPayoutDate(pendingWithdrawals),
  );
  const summaryLabel = expectedPayoutLabel
    ? `${totalAmountLabel} requested · first payout expected by ${expectedPayoutLabel}`
    : `${totalAmountLabel} requested`;

  const handleDrawerClosed = () => {
    const withdrawalId = withdrawalIdToOpenRef.current;
    withdrawalIdToOpenRef.current = null;
    if (!withdrawalId) return;
    router.push(
      transactionDetailsRoute(withdrawalId, { returnTo: homeRoute() }),
    );
  };

  const handleWithdrawalPress = (withdrawalId: string) => {
    if (withdrawalIdToOpenRef.current) return;
    withdrawalIdToOpenRef.current = withdrawalId;
    onClose();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      onClosed={handleDrawerClosed}
      maxHeight="screen-lg"
      scrollable
    >
      <View className="gap-4 pb-2">
        <View className="gap-1">
          <Text
            accessibilityRole="header"
            className="font-mulish-bold text-mobile-heading-2 text-text-primary"
          >
            {drawerTitle}
          </Text>
          <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
            <Numerals>{summaryLabel}</Numerals>
          </Text>
        </View>
        {withdrawals.map((withdrawal) => (
          <WithdrawalRequestCard
            key={withdrawal.id}
            withdrawal={withdrawal}
            orders={orders}
            isDrawerOpen={open}
            onPress={() => handleWithdrawalPress(withdrawal.id)}
          />
        ))}
        {withdrawals.length === 0 ? (
          <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
            No withdrawals are pending. Check History for the latest status.
          </Text>
        ) : null}
        <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
          Each folio can finish at a different time. Open a withdrawal to see
          its full status.
        </Text>
        <Button variant="outline" onPress={onClose}>
          Close
        </Button>
      </View>
    </Drawer>
  );
}
