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
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { router } from 'expo-router';

export type HomeTab = 'grow' | 'borrow' | 'activity' | 'refer';

const TABS: { id: HomeTab; label: string; Icon: LucideIcon }[] = [
  { id: 'grow', label: 'Grow', Icon: TrendingUp },
  { id: 'borrow', label: 'Borrow', Icon: HandCoins },
  { id: 'activity', label: 'Activity', Icon: ArrowLeftRight },
  { id: 'refer', label: 'Refer & Earn', Icon: Gift },
];

/** Bottom tab bar (`5723:21060`). */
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
    <View
      className="w-full flex-row items-center justify-between rounded-[24px] bg-bg-card px-space-24 py-space-12"
      style={{
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 16,
        elevation: 8,
      }}
    >
      {TABS.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <Pressable
            key={tab.id}
            accessibilityRole="button"
            className={cn(
              'items-center gap-1',
              !isActive && 'pt-1.5 opacity-50',
            )}
            onPress={() => selectTab(tab.id)}
          >
            {isActive ? (
              <View className="h-0.5 w-[55px] rounded-t-[4px] bg-brand-decorative" />
            ) : null}
            <View className="w-[55px] items-center">
              <NativeWindLucideIcon
                className="text-brand-icons"
                icon={tab.Icon}
                size={32}
              />
              <Text
                className={cn(
                  'text-center',
                  textStyleClassName(mobileTextStyles.body, {
                    colorClass: 'text-brand-icons',
                  }),
                )}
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
