import { cn } from '@/lib/cn';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme-tokens';
import { Pressable, Text, type PressableProps } from 'react-native';

export type McqButtonSize = 'default' | 'compact';

export interface McqButtonProps extends Omit<PressableProps, 'children'> {
  children: string;
  selected?: boolean;
  size?: McqButtonSize;
  className?: string;
}

const sizeClasses: Record<McqButtonSize, string> = {
  default: 'min-h-12 rounded-[24px] px-[25px] py-[13px]',
  compact: 'rounded-[60px] px-[17px] py-[9px]',
};

/** BM Design `MCQ button` — pill option for multi-choice rows. */
export function McqButton({
  children,
  selected = false,
  size = 'default',
  className,
  accessibilityRole = 'radio',
  ...pressableProps
}: McqButtonProps) {
  const isCompact = size === 'compact';

  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ selected }}
      className={cn(
        'min-w-0 flex-1 items-center justify-center',
        sizeClasses[size],
        selected
          ? isCompact
            ? 'border border-border-input bg-buttons-primary'
            : 'border border-brand-accent bg-buttons-primary'
          : 'border border-border-input bg-bg-input-field',
        className,
      )}
      {...pressableProps}
    >
      <Text
        className={textStyleClassName(
          isCompact ? mobileTextStyles.button : mobileTextStyles.body,
          {
            colorClass: selected ? 'text-text-on-accent' : 'text-text-primary',
          },
        )}
      >
        {children}
      </Text>
    </Pressable>
  );
}
