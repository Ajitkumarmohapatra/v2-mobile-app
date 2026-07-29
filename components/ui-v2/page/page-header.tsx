import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Image } from 'expo-image';

export interface PageHeaderProps {
  /** Left slot — e.g. a back button. Renders an empty spacer when null. */
  leftContent?: ReactNode;
  /** Right slot — e.g. a help/close button. Renders an empty spacer when null. */
  rightContent?: ReactNode;
  /** Show the BlinkMoney wordmark in the centre. Overridden by `centerContent`. */
  logo?: boolean;
  /** Centre page title. Used when `centerContent` is absent and `logo` is false. */
  pageName?: string;
  /** Explicit centre node. Wins over `logo` and `pageName`. */
  centerContent?: ReactNode;
  className?: string;
}

const headingClass = textStyleClassName(mobileTextStyles.h3, {
  colorClass: 'text-text-heading',
});

const WORDMARK = require('@/assets/images/bm-logo-wordmark.png');

export function PageHeader({
  leftContent = null,
  rightContent = null,
  logo = false,
  pageName,
  centerContent,
  className,
}: PageHeaderProps) {
  const center =
    centerContent ??
    (logo ? (
      <Image
        priority={'high'}
        source={WORDMARK}
        contentFit={'contain'}
        style={{ width: 140 * 1.25, height: 32 * 1.25 }}
        contentPosition={'center'}
      />
    ) : pageName ? (
      <Text className={headingClass} numberOfLines={1}>
        {pageName}
      </Text>
    ) : null);

  return (
    <View
      className={cn(
        'flex-3 relative flex w-full  flex-row items-center justify-between border-b border-border bg-bg-page pb-2',
        className,
      )}
    >
      <View className="flex flex-1 flex-row items-center justify-start">
        {leftContent}
      </View>
      <View className="flex w-full flex-1 flex-row items-center justify-center">
        {center}
      </View>
      <View className="flex flex-1  flex-row items-center justify-end">
        {rightContent}
      </View>
    </View>
  );
}
