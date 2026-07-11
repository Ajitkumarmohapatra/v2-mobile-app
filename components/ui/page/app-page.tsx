import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  type ViewProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type AppPageBodyAlign = 'start' | 'center';

export interface AppPageProps extends ViewProps {
  header?: ReactNode;
  /**
   * CTA / consent / toast block.
   * - `pinFooter` true → sibling under ScrollView (forms / keyboard)
   * - `pinFooter` false → end of scroll content (choice screens; no mid void)
   */
  footer?: ReactNode;
  /**
   * Pin footer below the scroll area. Default `true`.
   * Use `false` when content + CTA must pack as one stack (Intent).
   */
  pinFooter?: boolean;
  scroll?: boolean;
  /**
   * Alignment for short body content when the footer is pinned.
   * Matches `mobile-app` Enter Mobile (`justify-center`).
   */
  bodyAlign?: AppPageBodyAlign;
  contentClassName?: string;
  footerClassName?: string;
  /** BM Design screens use `pt-[55px]` below status — enforces minimum top inset on web. */
  designTopInset?: number;
  children?: ReactNode;
  className?: string;
}

/**
 * Screen shell (mirrors `mobile-app` AppPage layout fundamentals):
 *
 * ```
 * [safe top]
 * header
 * body (scroll)     ← top or center; never invent mid spacers
 * footer?           ← pinned OR trailing in content
 * [safe bottom]
 * ```
 *
 * Do NOT use `justify-between` between body pieces to “fill” tall phones —
 * that creates the dead band between cards and the CTA.
 */
export function AppPage({
  header,
  footer,
  pinFooter = true,
  scroll = true,
  bodyAlign = 'start',
  contentClassName,
  footerClassName,
  designTopInset,
  children,
  className,
  ...viewProps
}: AppPageProps) {
  const insets = useSafeAreaInsets();
  const topPad =
    designTopInset != null ? Math.max(insets.top, designTopInset) : insets.top;
  const bottomPad = Math.max(insets.bottom, 32);
  const sticky = Boolean(footer) && pinFooter;
  const trailing = Boolean(footer) && !pinFooter;
  const bodyJustify =
    sticky && bodyAlign === 'center' ? 'justify-center' : 'justify-start';
  const expandScrollContent = sticky && bodyAlign === 'center';

  const footerNode = footer ? (
    sticky ? (
      <View
        className={cn(
          'w-full shrink-0 gap-space-16 px-space-16 pt-space-16',
          footerClassName,
        )}
        style={{ paddingBottom: bottomPad }}
      >
        {footer}
      </View>
    ) : (
      <View
        className={cn('w-full gap-space-16 pt-space-16', footerClassName)}
        style={{ paddingBottom: bottomPad }}
      >
        {footer}
      </View>
    )
  ) : null;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className={cn('flex-1 bg-bg-page', className)}
      style={{ paddingTop: topPad }}
      {...viewProps}
    >
      <View className="mx-auto w-full max-w-[390px] flex-1">
        {header ? <View className="w-full shrink-0">{header}</View> : null}

        <View className="min-h-0 w-full flex-1 flex-col">
          {scroll ? (
            <ScrollView
              className="w-full flex-1"
              contentContainerClassName={cn(
                'w-full px-space-16',
                sticky
                  ? expandScrollContent
                    ? 'grow pb-space-16'
                    : 'pb-space-16'
                  : 'pb-0',
                bodyJustify,
                contentClassName,
              )}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {children}
              {trailing ? footerNode : null}
            </ScrollView>
          ) : (
            <View
              className={cn(
                'w-full flex-1 px-space-16 pt-space-16',
                sticky ? 'pb-space-16' : 'pb-0',
                bodyJustify,
                contentClassName,
              )}
            >
              {children}
              {trailing ? (
                <View className="mt-auto w-full">{footerNode}</View>
              ) : null}
            </View>
          )}

          {sticky ? footerNode : null}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

export default AppPage;
