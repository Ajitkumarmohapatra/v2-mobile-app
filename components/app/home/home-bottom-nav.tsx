import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { FC } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { SvgProps } from 'react-native-svg';

import ActivityIcon from '@/assets/images/home/nav/activity.svg';
import BorrowIcon from '@/assets/images/home/nav/borrow.svg';
import GrowIcon from '@/assets/images/home/nav/grow.svg';
import ReferIcon from '@/assets/images/home/nav/refer.svg';

export type HomeTab = 'grow' | 'borrow' | 'activity' | 'refer';

const TABS: { id: HomeTab; label: string; Icon: FC<SvgProps> }[] = [
  { id: 'grow', label: 'Grow', Icon: GrowIcon },
  { id: 'borrow', label: 'Borrow', Icon: BorrowIcon },
  { id: 'activity', label: 'Activity', Icon: ActivityIcon },
  { id: 'refer', label: 'Refer & Earn', Icon: ReferIcon },
];

/** Bottom tab bar (`5723:21060`). */
export function HomeBottomNav({
  activeTab = 'grow',
  onTabChange,
}: {
  activeTab?: HomeTab;
  onTabChange?: (tab: HomeTab) => void;
}) {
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
        const { Icon } = tab;

        return (
          <Pressable
            key={tab.id}
            accessibilityRole="button"
            className={cn(
              'items-center gap-1',
              !isActive && 'pt-1.5 opacity-50',
            )}
            onPress={() => onTabChange?.(tab.id)}
          >
            {isActive ? (
              <View className="h-0.5 w-[55px] rounded-t-[4px] bg-brand-decorative" />
            ) : null}
            <View className="w-[55px] items-center">
              <Icon height={32} width={32} />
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
