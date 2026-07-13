import { IconButton } from '@/components/ui/button/icon-button';
import { useThemeColors } from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

/** Home page header (`5723:21063`) — profile avatar + Help pill. */
export function HomeHeader({ onHelpPress }: { onHelpPress?: () => void }) {
  const colors = useThemeColors();

  return (
    <View className="w-full flex-row items-center justify-between px-space-16 pb-space-16 pt-space-8">
      <Pressable
        accessibilityRole="button"
        className="rounded-pill border border-border-accent bg-bg-card p-0.5"
        onPress={() => {}}
      >
        <View className="size-8 items-center justify-center overflow-hidden rounded-pill bg-bg-icon-bg">
          <Ionicons color={colors.brand.accent} name="person" size={18} />
        </View>
      </Pressable>

      <IconButton variant="help" onPress={onHelpPress} />
    </View>
  );
}
