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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Breathing room under the labels when the system leaves none of its own —
 * gesture navigation, or a device with no bottom inset at all.
 */
const MIN_BOTTOM_PADDING = 24;

const TABS: { id: HomeScreenKey; label: string; Icon: LucideIcon }[] = [
  { id: 'invest', label: 'Grow', Icon: TrendingUp },
  { id: 'borrow', label: 'Borrow', Icon: HandCoins },
  { id: 'activity', label: 'Activity', Icon: ArrowRightLeft },
  { id: 'refer', label: 'Rewards', Icon: Gift },
];

export function HomeTabs({
  screen,
  onSelect,
}: {
  screen: HomeScreenKey;
  onSelect: (next: HomeScreenKey) => void;
}) {
  const { selection } = useHaptics();
  // The bar sits outside `PageFrame`, pinned to the raw bottom of the screen,
  // so nothing above it has already answered the system navigation bar. Under
  // Android edge-to-edge that bar draws straight over the labels unless the
  // inset is paid here.
  const insets = useSafeAreaInsets();

  const selectTab = (tab: HomeScreenKey): void => {
    // Tapping the tab already showing changes nothing, so it stays silent.
    if (tab === screen) return;
    selection();
    onSelect(tab);
  };

  return (
    <View
      className="flex-4 absolute bottom-0 w-full flex-row items-end justify-between gap-2 overflow-hidden rounded-t-3xl bg-bg-card px-6 pt-0"
      style={{
        paddingBottom: Math.max(insets.bottom, MIN_BOTTOM_PADDING),
      }}
    >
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
                className={`${isActive ? 'text-brand-decorative' : 'text-brand-icons/50'}`}
                icon={tab.Icon}
                strokeWidth={1.2}
                size={24}
              />
              <Text
                className={`text-center font-mulish ${isActive ? 'font-mulish-bold text-mobile-body-text leading-[150%] text-brand-decorative' : 'text-mobile-secondary-text leading-[150%] text-brand-icons/50'}`}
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
