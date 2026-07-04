import { cn } from '@/lib/cn';
import {
  mobileTextStyles,
  textStyleClassName,
  textStyles,
  useThemeColors,
} from '@/lib/theme-tokens';
import { Ionicons } from '@expo/vector-icons';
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
const largeButtonTextClassName = textStyleClassName(textStyles['desktop-button-text']);

export type AppButtonSize = 'default' | 'large';

export interface AppButtonProps extends Omit<PressableProps, 'children' | 'disabled'> {
  variant?: AppButtonVariant;
  /** `large` — 63px onboarding CTA with optional trailing arrow. */
  size?: AppButtonSize;
  showTrailingArrow?: boolean;
  disabled?: boolean;
  loading?: boolean;
  children: ReactNode;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  className?: string;
  textClassName?: string;
  fullWidth?: boolean;
}

export function AppButton({
  variant = 'primary',
  size = 'default',
  showTrailingArrow = false,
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
  const useDisabledVariant = variant === 'disabled';
  const isLarge = size === 'large';
  /** Large onboarding CTA stays green when disabled; default 48px uses gray. */
  const isPrimaryMuted =
    isDisabled && !useDisabledVariant && variant === 'primary' && isLarge;
  const resolvedVariant: AppButtonVariant =
    useDisabledVariant || (isDisabled && !isPrimaryMuted) ? 'disabled' : variant;
  const labelVariant: AppButtonVariant = isPrimaryMuted ? 'primary' : resolvedVariant;

  const labelClassName = isLarge ? largeButtonTextClassName : buttonTextClassName;
  const primaryLabelClass =
    isLarge && labelVariant === 'primary' ? 'text-text-primary' : labelColorVariants[labelVariant];

  const spinnerColor =
    labelVariant === 'primary'
      ? colors.text.onAccent
      : resolvedVariant === 'ghost'
        ? colors.text.highlightedText
        : colors.text.primary;

  const trailingArrow =
    showTrailingArrow && !loading ? (
      <Ionicons
        color={
          labelVariant === 'primary' && isLarge
            ? colors.text.primary
            : labelVariant === 'primary'
              ? colors.text.onAccent
              : colors.text.primary
        }
        name="arrow-forward"
        size={14}
      />
    ) : null;

  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      className={cn(
        'flex-row items-center justify-center gap-space-8 rounded-button px-space-24',
        isLarge ? 'py-[18px]' : 'h-12',
        containerVariants[resolvedVariant],
        isPrimaryMuted && 'border border-border opacity-50',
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
                labelClassName,
                primaryLabelClass,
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
          {trailingArrow}
        </>
      )}
    </Pressable>
  );
}
