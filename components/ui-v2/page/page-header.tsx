import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';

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

/**
 * Three-slot header (left · centre · right) with a 1px bottom border. Full
 * width, `justify-between`, vertically centred. Centre precedence:
 * `centerContent` → `logo` → `pageName` → null.
 */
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
      <Text className="font-denton-bold text-mobile-heading-2 text-text-heading">
        BlinkMoney
      </Text>
    ) : pageName ? (
      <Text className={headingClass} numberOfLines={1}>
        {pageName}
      </Text>
    ) : null);

  return (
    <View
      className={cn(
        'relative flex w-full flex-row items-center justify-between border-b border-border bg-bg-page px-space-16 py-space-12',
        className,
      )}
    >
      <View className="flex flex-row items-center justify-start">
        {leftContent}
      </View>
      <View className="flex flex-row items-center justify-center">
        {center}
      </View>
      <View className="flex flex-row items-center justify-end">
        {rightContent}
      </View>
    </View>
  );
}
