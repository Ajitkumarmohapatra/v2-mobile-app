import { UserRound } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';

/** Home header avatar (`5723:21063`) — profile button for the PageHeader left slot. */
export function HomeAvatarButton() {
  return (
    <Pressable
      accessibilityRole="button"
      className="rounded-pill border border-border-accent bg-bg-card p-0.5"
    >
      <View className="size-8 items-center justify-center overflow-hidden rounded-pill bg-bg-icon-bg">
        <NativeWindLucideIcon
          className="text-brand-accent"
          icon={UserRound}
          size={18}
        />
      </View>
    </Pressable>
  );
}
