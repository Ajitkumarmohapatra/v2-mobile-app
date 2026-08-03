import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { Pressable, Text, type PressableProps } from 'react-native';

/** NativeWind classes for BM Design `Mobile/Hyperlinks` — 14px Mulish Bold. */
export const textLinkClassName =
  'font-mulish-bold text-mobile-hyperlinks leading-[150%] underline text-text-link';

export interface TextLinkProps extends Omit<PressableProps, 'children'> {
  children: string;
  className?: string;
  textClassName?: string;
}

/** BM Design inline / standalone text link (`Mobile/Hyperlinks`). */
export function TextLink({
  children,
  className,
  textClassName,
  accessibilityRole = 'link',
  ...pressableProps
}: TextLinkProps) {
  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      className={cn('self-start', className)}
      {...pressableProps}
    >
      <Text className={cn(textLinkClassName, textClassName)}>{children}</Text>
    </Pressable>
  );
}

/** Nested inside `Text` for multi-line legal copy (e.g. `ConsentText`). */
export function InlineTextLink({
  children,
  onPress,
  className,
}: {
  /** Accepts nested `Text` so a link carrying a figure can set it in mono. */
  children: ReactNode;
  onPress?: () => void;
  className?: string;
}) {
  return (
    <Text
      accessibilityRole="link"
      className={cn(
        textLinkClassName,
        className,
        ' items-center justify-center',
      )}
      onPress={onPress}
    >
      {children}
    </Text>
  );
}
