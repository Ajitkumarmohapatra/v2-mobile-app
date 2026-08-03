import { cn } from '@/lib/utils';
import { useCallback, useState } from 'react';
import { Pressable, View, type PressableProps } from 'react-native';

/** BM Design `Radio Button` — 20×20, selected / unselected. */
export interface RadioButtonProps extends Omit<PressableProps, 'children'> {
  selected?: boolean;
  defaultSelected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
  disabled?: boolean;
  className?: string;
}

export function RadioButton({
  selected: selectedProp,
  defaultSelected = false,
  onSelectedChange,
  disabled = false,
  className,
  accessibilityRole = 'radio',
  onPress,
  ...pressableProps
}: RadioButtonProps) {
  const [uncontrolledSelected, setUncontrolledSelected] =
    useState(defaultSelected);
  const isControlled = selectedProp !== undefined;
  const selected = isControlled ? selectedProp : uncontrolledSelected;

  const handlePress = useCallback(
    (event: Parameters<NonNullable<PressableProps['onPress']>>[0]) => {
      if (disabled || selected) return;

      if (!isControlled) {
        setUncontrolledSelected(true);
      }
      onSelectedChange?.(true);
      onPress?.(event);
    },
    [disabled, isControlled, onPress, onSelectedChange, selected],
  );

  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={handlePress}
      className={cn('size-5 items-center justify-center', className)}
      {...pressableProps}
    >
      <View
        className={cn(
          'size-5 items-center justify-center rounded-full border-2',
          selected ? 'border-border-accent' : 'border-border-input',
        )}
      >
        {selected ? (
          <View className="size-2.5 rounded-full bg-border-accent" />
        ) : null}
      </View>
    </Pressable>
  );
}
