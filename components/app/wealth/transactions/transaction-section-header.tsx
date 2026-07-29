import { Text, View } from 'react-native';

export function TransactionSectionHeader({
  title,
  count,
}: {
  title: string;
  count: number;
}) {
  return (
    <View className="w-full flex-row items-center justify-between bg-bg-page pb-space-8 pt-space-16">
      <View>
        <Text className="font-helvetica-heavy text-lg text-text-primary">
          {title}
        </Text>
        <Text className="font-helvetica text-xs text-text-secondary">
          {count} transaction{count === 1 ? '' : 's'}
        </Text>
      </View>
    </View>
  );
}
