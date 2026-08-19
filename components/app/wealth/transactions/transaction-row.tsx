import type { WealthTransactionItem } from '@/api/types/wealth';
import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
// import { Numerals } from '@/components/ui-v2/numerals';
import { getTransactionFundLabel } from '@/hooks/wealth/transactions/useWealthTransactions';
import { cn } from '@/lib/utils';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react-native';
import { Text, View } from 'react-native';

type StatusTone = 'success' | 'danger' | 'warning' | 'info' | 'muted';

const STATUS_CHIP_CLASS: Record<StatusTone, string> = {
  success: 'border-semantic-success/20 bg-semantic-succ-bg',
  danger: 'border-semantic-error/20 bg-semantic-error-bg',
  warning: 'border-semantic-warning/20 bg-semantic-warn-bg',
  info: 'border-brand-secondary/20 bg-brand-tint-light',
  muted: 'border-border-subtle bg-bg-page',
};

const STATUS_TEXT_CLASS: Record<StatusTone, string> = {
  success: 'text-semantic-success',
  danger: 'text-semantic-error',
  warning: 'text-semantic-warning',
  info: 'text-brand-secondary',
  muted: 'text-text-secondary',
};

function formatAmount(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function formatTransactionDate(dateValue: string): string {
  const timestamp = Date.parse(dateValue);
  if (!Number.isFinite(timestamp)) return dateValue || 'Date unavailable';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestamp));
}

function formatTransactionType(value: string): string {
  const normalized = value.trim().replace(/[_-]+/g, ' ');
  if (!normalized) return 'Transaction';
  return normalized
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

function getStatusTone(status: string): StatusTone {
  const normalized = status.trim().toLowerCase();
  if (['successful', 'invested', 'success', 'completed'].includes(normalized)) {
    return 'success';
  }
  if (['failed', 'failure', 'rejected', 'cancelled'].includes(normalized)) {
    return 'danger';
  }
  if (
    normalized.includes('pending') ||
    normalized.includes('processing') ||
    normalized.includes('initiated') ||
    normalized === 'submitted'
  ) {
    return 'warning';
  }
  return normalized ? 'info' : 'muted';
}

function TransactionDirectionIcon({ type }: { type: string }) {
  const normalized = type.trim().toLowerCase();
  const isWithdrawal =
    normalized.includes('withdraw') ||
    normalized.includes('redeem') ||
    normalized.includes('redemption');

  return (
    <View
      className={cn(
        'size-8 items-center justify-center rounded-full border',
        isWithdrawal
          ? 'border-semantic-warning/20 bg-semantic-warn-bg'
          : 'border-brand-secondary/15 bg-brand-tint-light',
      )}
    >
      <NativeWindLucideIcon
        className={
          isWithdrawal ? 'text-semantic-warning' : 'text-brand-secondary'
        }
        icon={isWithdrawal ? ArrowUpRight : ArrowDownLeft}
        size={17}
      />
    </View>
  );
}

function StatusChip({ status }: { status: string }) {
  const tone = getStatusTone(status);
  return (
    <View
      className={cn(
        'items-center justify-center rounded-full border px-2 py-0.5',
        STATUS_CHIP_CLASS[tone],
      )}
    >
      <Text
        className={cn(
          'font-mulish-bold text-mobile-chip-text leading-[120%]',
          STATUS_TEXT_CLASS[tone],
        )}
      >
        {status ? formatTransactionType(status) : 'Unknown'}
      </Text>
    </View>
  );
}

export function TransactionRow({
  transaction,
}: {
  transaction: WealthTransactionItem;
}) {
  const fundLabel = getTransactionFundLabel(transaction);
  // const orderId = getTransactionOrderId(transaction);
  const title = fundLabel || formatTransactionType(transaction.type);
  // const subtitle = [
  //   fundLabel ? formatTransactionType(transaction.type) : null,
  //   transaction.folioNumber ? `Folio ${transaction.folioNumber}` : null,
  //   !fundLabel && !transaction.folioNumber && orderId ? orderId : null,
  // ]
  //   .filter(Boolean)
  //   .join(' • ');

  return (
    <Card
      bg="card"
      border
      className=" rounded-xl "
      contentClassName="gap-2 px-3 py-2"
    >
      <View className="w-full flex-row items-center gap-1">
        <TransactionDirectionIcon type={transaction.type} />
        <View className="min-w-0 flex-1 gap-1">
          <Text
            className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
            numberOfLines={2}
          >
            {title}
          </Text>
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            {formatTransactionDate(transaction.date)}
          </Text>
          {/* {subtitle ? (
            <Text
              className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary"
              numberOfLines={1}
            >
              <Numerals>{subtitle}</Numerals>
            </Text>
          ) : null} */}
        </View>
        <View className="items-end gap-1">
          <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
            {formatAmount(transaction.amount)}
          </Text>
          <StatusChip status={transaction.status} />
        </View>
      </View>
      {/* {transaction.description ? (
        <Text className="w-full font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
          <Text className="font-mulish-bold text-text-primary">Remarks: </Text>
          <Numerals>{transaction.description}</Numerals>
        </Text>
      ) : null} */}
    </Card>
  );
}
