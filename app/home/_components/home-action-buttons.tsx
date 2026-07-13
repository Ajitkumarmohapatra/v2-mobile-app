import { AppButton } from '@/components/ui/button/button';
import { useThemeColors } from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

/** Invest more + Refer CTAs (`5723:20730`). */
export function HomeActionButtons() {
  const colors = useThemeColors();

  return (
    <View className="w-full flex-row gap-space-8">
      <AppButton
        className="flex-1"
        leftIcon={<Ionicons color={colors.text.onAccent} name="add" size={18} />}
        size="large"
        onPress={() => router.push('/wealth/sip/invest/create' as Href)}
      >
        Invest more
      </AppButton>

      <Pressable
        accessibilityRole="button"
        className="flex-row items-center justify-center gap-1 rounded-button border border-text-secondary bg-buttons-secondary px-space-24 py-space-16"
        onPress={() => {}}
      >
        <Ionicons color={colors.text.primary} name="gift-outline" size={18} />
        <Text className="font-mulish-bold text-[16px] text-text-primary">
          Refer
        </Text>
      </Pressable>
    </View>
  );
}
