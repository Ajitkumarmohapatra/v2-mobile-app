import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { formatTransactionAmount } from '@/lib/wealth/transaction-display';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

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
  totalMovement: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  const movement = formatTransactionAmount(totalMovement);

  return (
    <Pressable
      accessibilityLabel={`${title}, ${transactionCount} transactions, ${movement} movement`}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      className="w-full flex-row items-center justify-between gap-3 rounded-small-card bg-bg-card px-3 py-3 active:opacity-80"
      onPress={onToggle}
    >
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
          {title}
        </Text>
        <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
          <Numerals>
            {`${transactionCount} transactions · ${movement} movement`}
          </Numerals>
        </Text>
      </View>
      <NativeWindLucideIcon
        className="text-text-primary"
        icon={expanded ? ChevronUp : ChevronDown}
        size={20}
      />
    </Pressable>
  );
}
