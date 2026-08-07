import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { useHaptics } from '@/lib/haptics';
import { AppRoute, href } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { router } from 'expo-router';
import {
  Gift,
  HandCoins,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

export type HomeTab = 'invest' | 'borrow' | 'rewards';

const TABS: { id: HomeTab; label: string; Icon: LucideIcon }[] = [
  { id: 'invest', label: 'Invest', Icon: TrendingUp },
  { id: 'borrow', label: 'Borrow', Icon: HandCoins },
  { id: 'rewards', label: 'Rewards', Icon: Gift },
];

export function HomeBottomNav({
  activeTab = 'invest',
  onTabChange,
}: {
  activeTab?: HomeTab;
  onTabChange?: (tab: HomeTab) => void;
}) {
  const { selection } = useHaptics();

  const selectTab = (tab: HomeTab): void => {
    // Tapping the tab already showing changes nothing, so it stays silent.
    if (tab === activeTab) {
      onTabChange?.(tab);
      return;
    }
    selection();
    onTabChange?.(tab);
    if (tab === 'borrow') {
      router.push(href(AppRoute.BorrowUnlock));
      return;
    }
    if (tab === 'rewards') {
      logEvent(ANALYTICS_EVENT_NAMES.REWARDS_OPENED);
      router.navigate(href(AppRoute.Rewards));
      return;
    }
    // `navigate` rather than `push`: Invest is reached from Rewards, and a push
    // would stack a second dashboard on top of the one already below it.
    router.navigate(href(AppRoute.Home));
  };

  return (
    <View className="flex-4 absolute bottom-0 w-full flex-row items-end justify-between gap-2 rounded-3xl bg-bg-card px-4 pb-6 pt-2">
      {TABS.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <Pressable
            key={tab.id}
            accessibilityRole="button"
            className={cn('w-full flex-1 items-center gap-2')}
            onPress={() => selectTab(tab.id)}
          >
            <View
              className={`h-[3.2] w-full max-w-12 ${isActive ? 'bg-brand-decorative' : 'bg-none'}`}
            />
            <View
              className={`flex w-full flex-col items-center justify-center`}
            >
              <NativeWindLucideIcon
                className={`${isActive ? 'text-brand-decorative' : 'text-brand-icons'}`}
                icon={tab.Icon}
                strokeWidth={1.6}
                size={28}
              />
              <Text
                className={`text-center ${isActive ? 'text-mobile-body-text font-bold leading-[150%] text-brand-decorative' : 'text-mobile-secondary-text leading-[150%] text-brand-icons'}`}
              >
                {tab.label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
