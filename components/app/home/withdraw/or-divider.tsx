import { Text, View } from 'react-native';

/** Or divider (`5231:308032`). */
export function OrDivider() {
  return (
    <View className="w-full flex-row items-center gap-space-16 px-space-16">
      <View className="h-px flex-1 bg-border-strong" />
      <Text className="font-helvetica text-mobile-secondary-text leading-150 text-text-primary">
        Or
      </Text>
      <View className="h-px flex-1 bg-border-strong" />
    </View>
  );
}
