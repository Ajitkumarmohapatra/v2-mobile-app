import { router } from 'expo-router';
import { UserRound } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { AppRoute, href } from '@/lib/routes';

/** Home header avatar (`5723:21063`) — profile button for the PageHeader left slot. */
export function HomeAvatarButton() {
  return (
    <Pressable
      accessibilityLabel="Open profile"
      accessibilityRole="button"
      className="rounded-pill border border-border-accent bg-bg-card p-0.5"
      onPress={() => {
        logEvent(ANALYTICS_EVENT_NAMES.PROFILE_OPENED);
        router.push(href(AppRoute.Profile));
      }}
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
