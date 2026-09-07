import { cn } from '@/lib/utils';
import { Pressable, Text, type PressableProps } from 'react-native';

export type McqButtonSize = 'default' | 'compact';
export type McqButtonVariant = 'filled' | 'outline';

export interface McqButtonProps extends Omit<PressableProps, 'children'> {
  children: string;
  selected?: boolean;
  size?: McqButtonSize;
  variant?: McqButtonVariant;
  className?: string;
}

const sizeClasses: Record<McqButtonSize, string> = {
  default: 'min-h-12 rounded-[24px] px-[25px] py-[13px]',
  compact: 'min-h-9 rounded-[60px] px-[17px] py-[9px]',
};

/** BM Design `MCQ button` — pill option for multi-choice rows. */
export function McqButton({
  children,
  selected = false,
  size = 'default',
  variant = 'filled',
  className,
  accessibilityRole = 'radio',
  ...pressableProps
}: McqButtonProps) {
  const isCompact = size === 'compact';
  const isOutline = variant === 'outline';

  const selectedClasses = isOutline
    ? 'border border-border-focus bg-brand-accent/15'
    : isCompact
      ? 'border border-border-input bg-buttons-primary'
      : 'border border-brand-accent bg-buttons-primary';

  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ selected }}
      className={cn(
        'min-w-0 flex-1 items-center justify-center',
        sizeClasses[size],
        selected
          ? selectedClasses
          : 'border border-border-input bg-bg-input-field',
        className,
      )}
      {...pressableProps}
    >
      <Text
        numberOfLines={1}
        className={cn(
          'font-mulish-bold text-mobile-secondary-text leading-[150%]',
          selected && !isOutline ? 'text-text-on-accent' : 'text-text-primary',
        )}
      >
        {children}
      </Text>
    </Pressable>
  );
}
