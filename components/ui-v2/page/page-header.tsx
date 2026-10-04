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
  /**
   * Route-driven setup position. Disable for the success screen rendered
   * inline on the consent route, where the route still resolves to a setup step.
   */
  stepper?: boolean;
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
  stepper = true,
  className,
}: PageHeaderProps) {
  const wordmark = useWordmarkSource();
  let center = centerContent ?? null;

  if (center == null && logo) {
    center = (
      <IllustrationImage
        aspectRatio={184 / 45}
        containerClassName="max-w-wordmark"
        priority={'high'}
        source={wordmark}
        contentPosition={'center'}
      />
    );
  }

  if (center == null && pageName) {
    center = (
      <Text
        className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-heading"
        numberOfLines={1}
      >
        {pageName}
      </Text>
    );
  }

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
      className={cn(
        'relative z-[2] w-full flex-1 shrink-0 grow-0 bg-bg-page p-1',
        className,
        bottomBorder && !logo ? 'border-b-[0.5px] border-border-strong' : '',
      )}
    >
      <View className="flex min-h-16 w-full flex-row items-center justify-between px-page-gutter py-0 compact:px-page-gutter-compact wide:px-page-gutter-wide">
        <View className="min-w-fit flex-1 flex-row items-center justify-start">
          {leftContent}
        </View>
        <View className="min-w-0 flex-[2] items-center justify-center px-2">
          <View className="w-full min-w-0 flex-row items-center justify-center">
            {center}
          </View>
          {stepper ? <FlowStepper /> : null}
        </View>
        <View className="min-w-fit flex-1 flex-row items-center justify-end">
          {right}
        </View>
      </View>
    </View>
  );
}
PageHeader.pageSlot = 'header' as const;
