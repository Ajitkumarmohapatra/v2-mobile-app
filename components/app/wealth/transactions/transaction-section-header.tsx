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
        <Text className="font-mulish-heavy text-mobile-heading-3 leading-[150%] text-text-primary">
          {title}
        </Text>
        <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
          <Text className="font-mulish">{count}</Text> transaction
          {count === 1 ? '' : 's'}
        </Text>
      </View>
    </View>
  );
}
