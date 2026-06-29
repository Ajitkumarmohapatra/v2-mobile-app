import { cn } from '@/lib/cn';
import { mobileTextStyles, textStyleClassName, useThemeColors } from '@/lib/theme-tokens';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  type PressableProps,
} from 'react-native';

/** BM Design `App Button` — variants: Primary, Secondary, Ghost, Disabled. */
export type AppButtonVariant = 'primary' | 'secondary' | 'ghost' | 'disabled';

const containerVariants: Record<AppButtonVariant, string> = {
  primary: 'bg-buttons-primary',
  secondary: 'border border-text-secondary bg-buttons-secondary',
  ghost: 'bg-transparent',
  disabled: 'border border-border bg-buttons-disabled',
};

const labelColorVariants: Record<AppButtonVariant, string> = {
  primary: 'text-text-on-accent',
  secondary: 'text-text-primary',
  ghost: 'text-text-highlighted-text',
  disabled: 'text-text-tertiary',
};

const buttonTextClassName = textStyleClassName(mobileTextStyles.button);

export interface AppButtonProps extends Omit<PressableProps, 'children' | 'disabled'> {
  /** Visual style from BM Design `App Button` component set. */
  variant?: AppButtonVariant;
  /** When true, applies the Disabled variant and blocks presses. */
  disabled?: boolean;
  /** Shows a spinner and blocks presses. */
  loading?: boolean;
  children: ReactNode;
  /** Optional leading icon slot (Figma: `Icon`). */
  leftIcon?: ReactNode;
  /** Optional trailing icon slot (Figma: `Icon2`). */
  rightIcon?: ReactNode;
  className?: string;
  textClassName?: string;
  /** Stretch to parent width — default `true` (matches onboarding CTAs). */
  fullWidth?: boolean;
}

export function AppButton({
  variant = 'primary',
  disabled = false,
  loading = false,
  children,
  leftIcon,
  rightIcon,
  className,
  textClassName,
  fullWidth = true,
  accessibilityRole = 'button',
  ...pressableProps
}: AppButtonProps) {
  const colors = useThemeColors();
  const isDisabled = disabled || loading || variant === 'disabled';
  const resolvedVariant: AppButtonVariant = isDisabled ? 'disabled' : variant;

  const spinnerColor =
    resolvedVariant === 'primary'
      ? colors.text.onAccent
      : resolvedVariant === 'ghost'
        ? colors.text.highlightedText
        : colors.text.primary;

  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      className={cn(
        'h-12 flex-row items-center justify-center gap-space-8 rounded-button px-space-24',
        containerVariants[resolvedVariant],
        fullWidth && 'w-full',
        !isDisabled && 'active:opacity-90',
        className,
      )}
      {...pressableProps}
    >
      {loading ? (
        <ActivityIndicator color={spinnerColor} size="small" />
      ) : (
        <>
          {leftIcon ? <View className="shrink-0">{leftIcon}</View> : null}
          {typeof children === 'string' ? (
            <Text
              className={cn(
                buttonTextClassName,
                labelColorVariants[resolvedVariant],
                textClassName,
              )}
              numberOfLines={1}
            >
              {children}
            </Text>
          ) : (
            children
          )}
          {rightIcon ? <View className="shrink-0">{rightIcon}</View> : null}
        </>
      )}
    </Pressable>
  );
}
