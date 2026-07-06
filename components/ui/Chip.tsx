import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { Pressable, Text, View, type PressableProps } from 'react-native';

export interface ChipProps extends Omit<PressableProps, 'children'> {
  children: string;
  selected?: boolean;
  icon?: ReactNode;
  /** Placeholder style for “Add goal” etc. */
  placeholder?: boolean;
  className?: string;
}

/** BM Design `Chip` / goal pill — selectable rounded chip. */
export function Chip({
  children,
  selected = false,
  icon,
  placeholder = false,
  className,
  accessibilityRole = 'button',
  ...pressableProps
}: ChipProps) {
  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ selected }}
      className={cn(
        'flex-row items-center gap-1 rounded-pill border px-space-12 py-space-8',
        placeholder
          ? 'border-border-input bg-bg-input-field'
          : selected
            ? 'border-border-focus bg-bg-input-field'
            : 'border-border-input bg-bg-input-field',
        className,
      )}
      {...pressableProps}
    >
      {icon ? (
        <View className="size-3 items-center justify-center">{icon}</View>
      ) : null}
      <Text
        className={textStyleClassName(mobileTextStyles.secondary, {
          colorClass: placeholder
            ? 'text-text-placeholder'
            : 'text-text-primary',
        })}
      >
        {children}
      </Text>
    </Pressable>
  );
}
