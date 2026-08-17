import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { cn } from '@/lib/utils';
import { ChevronLeft, Headset, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, Text, type PressableProps } from 'react-native';

export type IconButtonVariant = 'back' | 'help';

const containerClasses: Record<IconButtonVariant, string> = {
  back: 'h-10 flex-row items-center justify-center gap-1 rounded-pill border border-border bg-buttons-secondary px-3',
  help: 'h-10 flex-row items-center justify-center gap-1 rounded-pill border border-border bg-buttons-secondary px-3',
};

/** Lucide glyphs, for the variants that use one. */
const iconGlyphs: Partial<
  Record<
    IconButtonVariant,
    { icon: LucideIcon; size: number; className: string }
  >
> = {
  back: { icon: ChevronLeft, size: 18, className: 'text-text-primary' },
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

  const defaultIcon = glyph ? (
    <NativeWindLucideIcon
      className={glyph.className}
      icon={glyph.icon}
      size={glyph.size}
    />
  ) : (
    <NativeWindLucideIcon
      className="text-text-primary"
      icon={Headset}
      size={18}
    />
  );

  return (
    <Pressable
      accessibilityLabel={text}
      accessibilityRole={accessibilityRole}
      className={cn(containerClasses[variant], className)}
      {...pressableProps}
    >
      {icon ?? defaultIcon}
      <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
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
