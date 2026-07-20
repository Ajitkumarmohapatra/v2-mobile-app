import {
  ArrowLeftRight,
  Gift,
  HandCoins,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { AppRoute, href } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { router } from 'expo-router';

export type HomeTab = 'grow' | 'borrow' | 'activity' | 'refer';

const TABS: { id: HomeTab; label: string; Icon: LucideIcon }[] = [
  { id: 'grow', label: 'Grow', Icon: TrendingUp },
  { id: 'borrow', label: 'Borrow', Icon: HandCoins },
  { id: 'activity', label: 'Activity', Icon: ArrowLeftRight },
  { id: 'refer', label: 'Refer & Earn', Icon: Gift },
];

export function HomeBottomNav({
  activeTab = 'grow',
  onTabChange,
}: {
  activeTab?: HomeTab;
  onTabChange?: (tab: HomeTab) => void;
}) {
  const selectTab = (tab: HomeTab): void => {
    onTabChange?.(tab);
    if (tab === 'activity') {
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_TRANSACTIONS_OPENED, {
        source_is_bottom_navigation: true,
      });
      router.push(href(AppRoute.WealthTransactions));
    }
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
              className={`h-[3.2] w-full max-w-[48px] ${isActive ? 'bg-brand-decorative' : 'bg-none'}`}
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
                className={`text-center  leading-[100%] ${isActive ? 'text-base font-bold text-brand-decorative' : 'text-sm text-brand-icons'}`}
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
