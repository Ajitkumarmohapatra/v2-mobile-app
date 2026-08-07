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
  bottomBorder?: boolean;
  /** Centre page title. Used when `centerContent` is absent and `logo` is false. */
  pageName?: string;
  /** Explicit centre node. Wins over `logo` and `pageName`. */
  centerContent?: ReactNode;
  className?: string;
}
export function PageHeader({
  leftContent = null,
  rightContent = null,
  logo = false,
  bottomBorder = true,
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
      <Text
        className={
          'font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-heading'
        }
        numberOfLines={1}
      >
        {pageName}
      </Text>
    ) : null);

  return (
    <View
      className={cn(
        'relative z-[2] flex min-h-16 w-full shrink-0 grow-0 flex-row items-center justify-between bg-bg-page px-page-gutter py-4 compact:px-page-gutter-compact wide:px-page-gutter-wide',
        className,
        bottomBorder && !logo ? 'border-b border-border' : '',
      )}
    >
      <View className="min-w-fit flex-1 flex-row items-center justify-start">
        {leftContent}
      </View>
      <View
        className={cn(
          'min-w-0 flex-[2] flex-row items-center justify-center px-2',
        )}
      >
        {center}
      </View>
      <View className="min-w-fit flex-1 flex-row items-center justify-end">
        {rightContent}
      </View>
    </View>
  );
}

/* Slot tag, not component identity: `Page` hoists the header out of the
   scroller by reading this. An `element.type === PageHeader` check survives
   neither Fast Refresh (a reloaded module gets a fresh identity while `Page`
   still holds the old reference) nor a second copy of the module — and when it
   misses, the header silently falls into the scrolling body. */
PageHeader.pageSlot = 'header' as const;
