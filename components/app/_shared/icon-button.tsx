import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { ChevronLeft, CircleHelp, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, Text, type PressableProps } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';

export type IconButtonVariant = 'back' | 'help';

const containerClasses: Record<IconButtonVariant, string> = {
  back: 'h-10 w-[71px] flex-row items-center justify-center gap-space-4 rounded-pill bg-bg-page px-space-12',
  help: 'h-10 flex-row items-center justify-center gap-space-8 rounded-pill border border-brand-tint-border bg-buttons-secondary px-space-12',
};

const iconGlyphs: Record<
  IconButtonVariant,
  { icon: LucideIcon; size: number; className: string }
> = {
  back: { icon: ChevronLeft, size: 18, className: 'text-text-primary' },
  help: { icon: CircleHelp, size: 20, className: 'text-brand-secondary' },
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
  const text = label ?? labels[variant];
  const glyph = iconGlyphs[variant];

  return (
    <Pressable
      accessibilityLabel={text}
      accessibilityRole={accessibilityRole}
      className={cn(containerClasses[variant], className)}
      {...pressableProps}
    >
      {icon ?? (
        <NativeWindLucideIcon
          className={glyph.className}
          icon={glyph.icon}
          size={glyph.size}
        />
      )}
      <Text
        className={cn(
          'font-helvetica-bold',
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
