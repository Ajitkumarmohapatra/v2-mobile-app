import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { useHaptics } from '@/lib/haptics';
import type { HomeScreenKey } from '@/lib/home/home-screen';
import { cn } from '@/lib/utils';
import {
  ArrowRightLeft,
  Gift,
  HandCoins,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

const TABS: { id: HomeScreenKey; label: string; Icon: LucideIcon }[] = [
  { id: 'invest', label: 'Invest', Icon: TrendingUp },
  { id: 'borrow', label: 'Borrow', Icon: HandCoins },
  { id: 'activity', label: 'Activity', Icon: ArrowRightLeft },
  { id: 'refer', label: 'Rewards', Icon: Gift },
];

/**
 * Home's bottom navigation — a state switcher, not a navigator.
 *
 * It reports the tab the user pressed and nothing else. The shell turns that
 * into the `screen` query parameter, which is what makes the active tab a
 * function of the URL rather than of whichever dashboard happens to be mounted.
 */
export function HomeTabs({
  screen,
  onSelect,
}: {
  screen: HomeScreenKey;
  onSelect: (next: HomeScreenKey) => void;
}) {
  const { selection } = useHaptics();

  const selectTab = (tab: HomeScreenKey): void => {
    // Tapping the tab already showing changes nothing, so it stays silent.
    if (tab === screen) return;
    selection();
    onSelect(tab);
  };

  return (
    <View className="flex-4 absolute bottom-0 w-full flex-row items-end justify-between gap-2 overflow-hidden rounded-t-3xl bg-bg-card px-6 pb-6 pt-0">
      {TABS.map((tab) => {
        const isActive = tab.id === screen;
        return (
          <Pressable
            key={tab.id}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
            className={cn('w-full flex-1 items-center gap-2')}
            onPress={() => selectTab(tab.id)}
          >
            <View
              className={`h-0.5 w-full max-w-full ${isActive ? 'bg-brand-decorative' : 'bg-none'}`}
            />
            <View
              className={`flex w-full flex-col items-center justify-center`}
            >
              <NativeWindLucideIcon
                className={`${isActive ? 'text-brand-decorative' : 'text-brand-icons'}`}
                icon={tab.Icon}
                strokeWidth={1.2}
                size={24}
              />
              <Text
                className={`text-center font-mulish ${isActive ? 'font-mulish-bold text-mobile-body-text leading-[150%] text-brand-decorative' : 'text-mobile-secondary-text leading-[150%] text-brand-icons'}`}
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
