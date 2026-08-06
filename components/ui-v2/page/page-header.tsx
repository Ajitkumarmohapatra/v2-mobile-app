import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { useWordmarkSource } from '@/lib/assets';
import { cn } from '@/lib/utils';

import { IllustrationImage } from '../image';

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

const headingClass =
  'font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-heading';

export function PageHeader({
  leftContent = null,
  rightContent = null,
  logo = false,
  pageName,
  centerContent,
  className,
}: PageHeaderProps) {
  const wordmark = useWordmarkSource();
  const center =
    centerContent ??
    (logo ? (
      <IllustrationImage
        aspectRatio={184 / 45}
        containerClassName="max-w-wordmark"
        priority={'high'}
        source={wordmark}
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
        'relative flex w-full flex-row items-center justify-between border-b border-border bg-bg-page py-1 pb-2',
        className,
      )}
    >
      <View className="min-w-0 flex-1 flex-row items-center justify-start">
        {leftContent}
      </View>
      <View className="min-w-0 flex-[2] flex-row items-center justify-center px-2">
        {center}
      </View>
      <View className="min-w-0 flex-1 flex-row items-center justify-end">
        {rightContent}
      </View>
    </View>
  );
}
