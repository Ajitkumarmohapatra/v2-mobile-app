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
   * Draw the setup progress bar when the route has a position for it.
   *
   * Almost every screen leaves this alone: the route decides, which is what
   * keeps a screen from disagreeing with itself across its own loading, error
   * and retry states. The exception is a screen that renders *past the end* of
   * setup on a route that is still a setup route — the celebration the consent
   * screen shows inline once its OTP succeeds. The route cannot tell that state
   * from the OTP before it, so the screen says so here.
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
      className={cn(
        'relative z-[2] w-full shrink-0 grow-0 gap-4 bg-bg-page p-1',
        className,
        bottomBorder && !logo ? 'border-b-[0.5px] border-border-strong' : '',
      )}
    >
      <View className="flex min-h-16 w-full flex-row items-center justify-between px-page-gutter py-0 compact:px-page-gutter-compact wide:px-page-gutter-wide">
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
      {stepper ? (
        <FlowStepper className="px-page-gutter compact:px-page-gutter-compact wide:px-page-gutter-wide" />
      ) : null}
    </View>
  );
}
PageHeader.pageSlot = 'header' as const;
