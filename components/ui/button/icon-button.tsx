import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, Text, type PressableProps } from 'react-native';

export type IconButtonVariant = 'back' | 'help';

const containerClasses: Record<IconButtonVariant, string> = {
  back: 'h-10 w-[71px] flex-row items-center justify-center gap-space-4 rounded-pill bg-bg-page px-space-12',
  help: 'h-10 flex-row items-center justify-center gap-space-8 rounded-pill border border-brand-tint-border bg-buttons-secondary px-space-12',
};

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const iconGlyphs: Record<
  IconButtonVariant,
  { name: IoniconName; size: number }
> = {
  back: { name: 'chevron-back', size: 18 },
  help: { name: 'help-circle-outline', size: 20 },
};

const labels: Record<IconButtonVariant, string> = {
  back: 'Back',
  help: 'Help',
};

export interface IconButtonProps extends Omit<PressableProps, 'children'> {
  variant: IconButtonVariant;
  label?: string;
  icon?: ReactNode;
  className?: string;
}

/** BM Design `Icons Buttons` — Back / Help nav pills (`5170:24144`). */
export function IconButton({
  variant,
  label,
  icon,
  className,
  accessibilityRole = 'button',
  ...pressableProps
}: IconButtonProps) {
  const colors = useThemeColors();
  const text = label ?? labels[variant];
  const glyph = iconGlyphs[variant];
  const iconColor =
    variant === 'help' ? colors.brand.secondary : colors.text.primary;

  return (
    <Pressable
      accessibilityLabel={text}
      accessibilityRole={accessibilityRole}
      className={cn(containerClasses[variant], className)}
      {...pressableProps}
    >
      {icon ?? (
        <Ionicons color={iconColor} name={glyph.name} size={glyph.size} />
      )}
      <Text
        className={cn(
          'font-mulish-bold',
          textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-primary',
          }),
        )}
      >
        {text}
      </Text>
    </Pressable>
  );
}

/** Invisible spacer matching Back pill width — keeps nav layouts aligned. */
export function IconButtonSpacer({ className }: { className?: string }) {
  return (
    <IconButton
      accessible={false}
      className={cn('opacity-0', className)}
      pointerEvents="none"
      variant="back"
    />
  );
}
