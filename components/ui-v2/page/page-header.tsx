import { FaqHelpButton } from '@/components/app/_shared/faq-help';
import { FlowStepper } from '@/components/app/_shared/flow-stepper';
import { useWordmarkSource } from '@/lib/assets';
import type { FAQPage } from '@/lib/faq';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { IllustrationImage } from '../image';

export interface PageHeaderProps {
  leftContent?: ReactNode;
  rightContent?: ReactNode;
  faqPage?: FAQPage;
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
  faqPage,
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

  const help = faqPage ? <FaqHelpButton faqPage={faqPage} /> : null;
  const right =
    help && rightContent ? (
      <View className="flex-row items-center gap-2">
        {rightContent}
        {help}
      </View>
    ) : (
      (help ?? rightContent)
    );

  return (
    <View
      className={cn('relative z-[2] w-full shrink-0 grow-0 gap-4 bg-none pb-4')}
    >
      <View
        className={cn(
          'relative z-[2] w-full shrink-0 grow-0 bg-bg-page',
          className,
          bottomBorder && !logo ? 'border-b border-border' : '',
        )}
      >
        <View className="flex min-h-16 w-full flex-row items-center justify-between px-page-gutter py-4 compact:px-page-gutter-compact wide:px-page-gutter-wide">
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
            {right}
          </View>
        </View>
      </View>
      <FlowStepper className="px-page-gutter compact:px-page-gutter-compact wide:px-page-gutter-wide" />
    </View>
  );
}
PageHeader.pageSlot = 'header' as const;
