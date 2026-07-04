import { cn } from '@/lib/cn';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme-tokens';
import { Pressable, Text, type PressableProps } from 'react-native';

export interface McqButtonProps extends Omit<PressableProps, 'children'> {
  children: string;
  selected?: boolean;
  className?: string;
}

/** BM Design `MCQ button` — pill option for multi-choice rows. */
export function McqButton({
  children,
  selected = false,
  className,
  accessibilityRole = 'radio',
  ...pressableProps
}: McqButtonProps) {
  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ selected }}
      className={cn(
        'min-h-12 items-center justify-center rounded-[24px] px-[25px] py-[13px]',
        selected
          ? 'border border-brand-accent bg-buttons-primary'
          : 'border border-border-input bg-bg-input-field',
        className,
      )}
      {...pressableProps}
    >
      <Text
        className={textStyleClassName(mobileTextStyles.body, {
          colorClass: selected ? 'text-text-on-accent' : 'text-text-primary',
        })}
      >
        {children}
      </Text>
    </Pressable>
  );
}
