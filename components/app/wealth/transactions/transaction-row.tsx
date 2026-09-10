import {
  TransactionTone,
  type WealthTransactionItem,
} from '@/api/types/wealth';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { cn } from '@/lib/utils';
import {
  formatTransactionAmount,
  formatTransactionDate,
  isWithdrawal,
  resolveTransactionTitle,
  toneChipClass,
  toneTextClass,
  transactionStatusLabel,
  transactionTone,
  transactionTypeLabel,
} from '@/lib/wealth/transaction-display';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  X,
} from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

/**
 * The row's glyph: direction for anything still on track, a cross once the row
 * tones as an error. Read from the resolved `tone` rather than from `status`
 * directly, so a status this build has not heard of is still drawn from
 * whatever core-server published for it.
 */
function TransactionIcon({
  type,
  tone,
}: {
  type: string;
  tone: TransactionTone | null;
}) {
  const failed = tone === TransactionTone.ERROR;
  const withdrawal = isWithdrawal(type);
  const icon = failed ? X : withdrawal ? ArrowDownLeft : ArrowUpRight;
  const iconClass = failed
    ? 'text-semantic-error'
    : withdrawal
      ? 'text-semantic-warning'
      : 'text-semantic-success';

  return (
    <View className="size-10 items-center justify-center rounded-full bg-bg-elevated">
      <NativeWindLucideIcon
        className={iconClass}
        icon={icon}
        size={18}
        strokeWidth={2.4}
      />
    </View>
  );
}

/** Status pill. Copy is core-server's; the colour is `transactionTone`'s. */
function StatusChip({
  label,
  tone,
}: {
  label: string;
  tone: TransactionTone | null;
}) {
  return (
    <View
      className={cn(
        'items-center justify-center rounded-pill border px-2 py-px',
        toneChipClass(tone),
      )}
    >
      <Text
        className={cn(
          'font-mulish-bold text-mobile-chip-text leading-[100%]',
          toneTextClass(tone),
        )}
      >
        {label}
      </Text>
    </View>
  );
}

export interface TransactionRowProps {
  transaction: WealthTransactionItem;
  showDivider: boolean;
  onPress?: () => void;
}

/** One transaction on the History list (`Transactions`, row spec). */
export function TransactionRow({
  transaction,
  showDivider,
  onPress,
}: TransactionRowProps) {
  const title = resolveTransactionTitle(transaction);
  const date = formatTransactionDate(transaction.date);
  const typeLabel = transactionTypeLabel(transaction.type);
  const subtitle = [typeLabel, date].filter(Boolean).join('  |  ');
  const amount = formatTransactionAmount(transaction.amount);
  // Both resolve against `status` when core-server published neither, which is
  // every payload from a build that predates the transaction-detail work.
  const tone = transactionTone(transaction.tone, transaction.status);
  const statusLabel = transactionStatusLabel(
    transaction.statusLabel,
    transaction.status,
  );

  return (
    <Pressable
      accessibilityHint={
        onPress ? 'Opens this transaction’s details' : undefined
      }
      accessibilityLabel={`${title}, ${subtitle}, ${amount}, ${statusLabel}`}
      accessibilityRole={onPress ? 'button' : 'text'}
      className="relative w-full flex-row items-center gap-2 px-4 py-4 active:opacity-80"
      disabled={!onPress}
      onPress={onPress}
    >
      <TransactionIcon tone={tone} type={transaction.type} />

      <View className="min-w-0 flex-1 items-start gap-0.5">
        <Text
          className="font-mulish text-mobile-secondary-text leading-[150%] text-text-primary"
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary"
            numberOfLines={1}
          >
            <Numerals>{subtitle}</Numerals>
          </Text>
        ) : null}
      </View>

      <View className="shrink-0 items-end gap-1">
        <Text className="font-mulish-semibold text-mobile-secondary-text leading-[150%] text-text-primary">
          {amount}
        </Text>
        {statusLabel ? <StatusChip label={statusLabel} tone={tone} /> : null}
      </View>
      <View className="w-fit shrink items-center justify-center">
        <NativeWindLucideIcon
          className="shrink-0 text-text-secondary"
          icon={ChevronRight}
          size={20}
        />
      </View>
      {showDivider ? (
        <View className="absolute inset-x-4 bottom-0 h-px bg-border-subtle" />
      ) : null}
    </Pressable>
  );
}
