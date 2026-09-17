import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { formatTransactionMonthSummary } from '@/lib/wealth/transaction-display';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

// Hidden until the movement total from the API is correct.
const SHOW_MONTH_MOVEMENT = false;

/**
 * A collapsible month heading on the transactions list, e.g. `August 2026`.
 */
export function TransactionSectionHeader({
  title,
  transactionCount,
  totalMovement,
  expanded,
  onToggle,
}: {
  title: string;
  transactionCount: number;
  totalMovement: number | null;
  expanded: boolean;
  onToggle: () => void;
}) {
  const summary = SHOW_MONTH_MOVEMENT
    ? formatTransactionMonthSummary(transactionCount, totalMovement)
    : `${transactionCount} transactions`;
  const accessibilitySummary = summary.replace(' | ', ', ');

  return (
    <Pressable
      accessibilityLabel={`${title}, ${accessibilitySummary}`}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      className="w-full px-4 py-4 active:opacity-80"
      onPress={onToggle}
    >
      <View className="w-full">
        <View className="w-full flex-row items-center justify-between gap-2">
          <View className="min-w-0 flex-1 gap-0.5">
            <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
              {title}
            </Text>
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              <Numerals>{summary}</Numerals>
            </Text>
          </View>
          <NativeWindLucideIcon
            className="text-text-primary"
            icon={expanded ? ChevronUp : ChevronDown}
            size={20}
          />
        </View>
        {expanded ? (
          <View className="mt-3 h-px w-full bg-border-subtle" />
        ) : null}
      </View>
    </Pressable>
  );
}
