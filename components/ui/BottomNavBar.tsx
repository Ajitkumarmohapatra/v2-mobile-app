import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, Text, View } from 'react-native';

export type BottomNavItem = 'grow' | 'borrow' | 'activity' | 'refer';

const NAV_ITEMS: {
  id: BottomNavItem;
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
}[] = [
  { id: 'grow', label: 'Grow', icon: 'trending-up-outline' },
  { id: 'borrow', label: 'Borrow', icon: 'wallet-outline' },
  { id: 'activity', label: 'Activity', icon: 'list-outline' },
  { id: 'refer', label: 'Refer & earn', icon: 'gift-outline' },
];

export interface BottomNavBarProps {
  active: BottomNavItem;
  onChange: (item: BottomNavItem) => void;
  className?: string;
}

/** BM Design `Navbar- Home` — 4-tab bottom navigation. */
export function BottomNavBar({
  active,
  onChange,
  className,
}: BottomNavBarProps) {
  return (
    <View
      className={cn(
        'w-full flex-row items-center justify-between rounded-t-large-card bg-bg-card px-space-24 pb-space-16 pt-space-8',
        className,
      )}
    >
      {NAV_ITEMS.map((item) => {
        const selected = item.id === active;

        return (
          <Pressable
            key={item.id}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            className={cn(
              'items-center justify-center',
              selected ? 'opacity-100' : 'pt-1.5 opacity-50',
            )}
            onPress={() => onChange(item.id)}
          >
            {selected ? (
              <View className="mb-1 h-0.5 w-[55px] rounded-t-sm bg-brand-decorative" />
            ) : (
              <View className="mb-1 h-0.5 w-[55px] opacity-0" />
            )}
            <Ionicons
              color={selected ? '#9FE870' : '#F7FFF2'}
              name={item.icon}
              size={32}
            />
            <Text
              className={textStyleClassName(mobileTextStyles.body, {
                colorClass: 'text-brand-icons',
              })}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
