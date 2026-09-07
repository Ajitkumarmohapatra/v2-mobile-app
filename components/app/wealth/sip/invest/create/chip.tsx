import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { Pressable, Text, View, type PressableProps } from 'react-native';

export interface ChipProps extends Omit<PressableProps, 'children'> {
  children: string;
  selected?: boolean;
  icon?: ReactNode;
  placeholder?: boolean;
  className?: string;
  textClassName?: string;
}

export function Chip({
  children,
  selected = false,
  icon,
  placeholder = false,
  className,
  textClassName,
  accessibilityRole = 'button',
  ...pressableProps
}: ChipProps) {
  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ selected }}
      className={cn(
        'flex-row items-center justify-center gap-1 rounded-pill border px-3 py-2',
        placeholder
          ? 'border-border-input bg-bg-input-field'
          : selected
            ? 'border-brand-secondary bg-brand-secondary'
            : 'border-border-input bg-bg-chip',
        className,
      )}
      {...pressableProps}
    >
      {icon ? (
        <View className="size-3 items-center justify-center">{icon}</View>
      ) : null}
      <Text
        className={cn(
          'text-mobile-secondary-text leading-[150%]',
          placeholder
            ? 'text-text-placeholder'
            : selected
              ? 'text-neutrals-white'
              : 'text-text-primary',
          textClassName,
        )}
      >
        {children}
      </Text>
    </Pressable>
  );
}
