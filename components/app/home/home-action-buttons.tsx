import { Button } from '@/components/ui-v2/button';
import { AppRoute, href } from '@/lib/routes';
import { useThemeColors } from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

/** Invest more + Refer CTAs (`5723:20730`). */
export function HomeActionButtons() {
  const colors = useThemeColors();

  return (
    <View className="w-full flex-row gap-space-8">
      <Button
        className="flex-1"
        icon={Plus}
        iconPosition="left"
        size="lg"
        widthStyle="fill"
        onPress={() => router.push(href(AppRoute.SipInvestCreate))}
      >
        Invest more
      </Button>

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
