import { cn } from '@/lib/cn';
import { useThemeColors } from '@/lib/theme-tokens';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { Pressable, type PressableProps } from 'react-native';

/** BM Design `Checkbox` — 20×20, `Checked?=Yes` / `Checked?=No`. */
export interface CheckboxProps extends Omit<PressableProps, 'children'> {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

export function Checkbox({
  checked: checkedProp,
  defaultChecked = false,
  onCheckedChange,
  disabled = false,
  className,
  accessibilityRole = 'checkbox',
  onPress,
  ...pressableProps
}: CheckboxProps) {
  const colors = useThemeColors();
  const [uncontrolledChecked, setUncontrolledChecked] = useState(defaultChecked);
  const isControlled = checkedProp !== undefined;
  const checked = isControlled ? checkedProp : uncontrolledChecked;

  const handlePress = useCallback(
    (event: Parameters<NonNullable<PressableProps['onPress']>>[0]) => {
      if (disabled) return;

      const nextChecked = !checked;
      if (!isControlled) {
        setUncontrolledChecked(nextChecked);
      }
      onCheckedChange?.(nextChecked);
      onPress?.(event);
    },
    [checked, disabled, isControlled, onCheckedChange, onPress],
  );

  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={handlePress}
      className={cn(
        'size-5 items-center justify-center overflow-hidden rounded',
        checked
          ? 'bg-brand-accent'
          : 'border border-border-accent bg-neutrals-white',
        disabled && 'opacity-50',
        className,
      )}
      {...pressableProps}
    >
      {checked ? (
        <Ionicons color={colors.text.onAccent} name="checkmark" size={16} />
      ) : null}
    </Pressable>
  );
}
