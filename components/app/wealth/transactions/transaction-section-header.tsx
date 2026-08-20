import { Text, View } from 'react-native';

/**
 * A month divider on the transactions list, e.g. `Aug 2026`.
 *
 * Deliberately just the month: the count that used to sit under it restated
 * what the rows below already show, and pushed the first row of every section
 * further from its own heading.
 */
export function TransactionSectionHeader({ title }: { title: string }) {
  return (
    <View className="w-full bg-bg-page pb-1 pt-4">
      <Text className="font-mulish-extrabold text-mobile-heading-3 leading-[150%] text-text-primary">
        {title}
      </Text>
    </View>
  );
}
