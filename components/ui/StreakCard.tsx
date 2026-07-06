import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

export interface StreakCardProps {
  days: number;
  message: string;
  className?: string;
  trailing?: ReactNode;
}

/** BM Design `streak-card` — SIP streak summary. */
export function StreakCard({
  days,
  message,
  className,
  trailing,
}: StreakCardProps) {
  return (
    <View
      className={cn(
        'w-full flex-row items-center justify-between rounded-small-card bg-bg-card p-space-16',
        className,
      )}
    >
      <View className="gap-1">
        <Text
          className={textStyleClassName(mobileTextStyles.h3, {
            colorClass: 'text-text-highlighted-text',
          })}
        >
          {days}-day streak
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.secondary, {
            colorClass: 'text-text-secondary',
          })}
        >
          {message}
        </Text>
      </View>
      {trailing}
    </View>
  );
}
