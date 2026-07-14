import { useThemeColors } from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

/** Home header avatar (`5723:21063`) — profile button for the PageHeader left slot. */
export function HomeAvatarButton() {
  const colors = useThemeColors();

  return (
    <Pressable
      accessibilityRole="button"
      className="rounded-pill border border-border-accent bg-bg-card p-0.5"
      onPress={() => {}}
    >
      <View className="size-8 items-center justify-center overflow-hidden rounded-pill bg-bg-icon-bg">
        <Ionicons color={colors.brand.accent} name="person" size={18} />
      </View>
    </Pressable>
  );
}
