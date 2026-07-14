import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Pressable, Text, type PressableProps } from 'react-native';

/** NativeWind classes for BM Design `Mobile/Hyperlinks` — 14px Mulish Bold, #296700. */
export const textLinkClassName = textStyleClassName(
  mobileTextStyles.hyperlink,
  {
    colorClass: 'text-[#296700]',
  },
);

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
  children: string;
  onPress?: () => void;
  className?: string;
}) {
  return (
    <Text
      accessibilityRole="link"
      className={cn(textLinkClassName, className)}
      onPress={onPress}
    >
      {children}
    </Text>
  );
}
