import { Text, View } from 'react-native';

/** Or divider (`5231:308032`). */
export function OrDivider() {
  return (
    <View className="w-full flex-row items-center gap-4 px-4">
      <View className="h-px flex-1 bg-border-strong" />
      <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-primary">
        Or
      </Text>
      <View className="h-px flex-1 bg-border-strong" />
    </View>
  );
}
