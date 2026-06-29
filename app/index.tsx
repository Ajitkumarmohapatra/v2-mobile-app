import { Text, View } from 'react-native';

/**
 * Placeholder route. The boilerplate ships no feature UI — build screens under
 * `app/` per the design system. This confirms the app boots end-to-end.
 */
export default function Index() {
  return (
    <View className="flex-1 items-center justify-center bg-white">
      <Text className="text-lg font-semibold text-[#296600]">BlinkMoney</Text>
      <Text className="mt-2 text-sm text-gray-500">Boilerplate ready</Text>
    </View>
  );
}
