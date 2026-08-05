import { cva } from 'class-variance-authority';
import type { LucideIcon } from 'lucide-react-native';
import { LoaderCircle } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { Pressable, Text, type PressableProps } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { cn } from '@/lib/utils';

import { NativeWindLucideIcon } from '../nativewind-lucide-icon';
import { Numerals } from '../numerals';

/* -------------------------------------------------------------------------- */
/* Types                                                                       */
/* -------------------------------------------------------------------------- */

export type ButtonVariant =
  | 'default'
  | 'destructive'
  | 'outline'
  | 'secondary'
  | 'ghost'
  | 'link'
  | 'custom';

export type ButtonStatus = 'default' | 'loading' | 'disabled';

export type ButtonSize =
  | 'xs'
  | 'sm'
  | 'md'
  | 'lg'
  | 'icon-xs'
  | 'icon-sm'
  | 'icon-md'
  | 'icon-lg'
  | 'custom';

export type ButtonIconPosition = 'left' | 'right';
export type ButtonJustify = 'center' | 'start' | 'end';
export type ButtonAlign = 'center' | 'start' | 'end';
export type ButtonSizeStyle = 'fill' | 'fit' | 'fixed';

export interface ButtonProps extends Omit<
  PressableProps,
  'children' | 'disabled' | 'style'
> {
  variant?: ButtonVariant;
  status?: ButtonStatus;
  /** `md` default. `icon-*` sizes are square, for icon-only buttons. */
  size?: ButtonSize;
  /** Lucide icon component (e.g. `ArrowRight`). Presence renders an icon slot. */
  icon?: LucideIcon;
  /** Only relevant when `icon` is set. Default `right`. */
  iconPosition?: ButtonIconPosition;
  /** Overrides the inherited variant colour on the icon. */
  iconClassName?: string;
  /** Default `center`. */
  justify?: ButtonJustify;
  /** Default `center`. */
  align?: ButtonAlign;
  /** Gap between icon and label, in rem. Default `0.5rem`. */
  gap?: number;
  /** Default `fit`. */
  widthStyle?: ButtonSizeStyle;
  /** rem — required when `widthStyle="fixed"`; min-width for `fit`, max-width for `fill`. */
  width?: number;
  /** Default `fit`. */
  heightStyle?: ButtonSizeStyle;
  /** rem — required when `heightStyle="fixed"`; min-height for `fit`, max-height for `fill`. */
  height?: number;
  /** Always wins conflicts (last into `cn`). Primary lever for `variant="custom"`. */
  className?: string;
  /** Extra classes for the label `<Text>`. */
  textClassName?: string;
  children?: ReactNode;
}

/* -------------------------------------------------------------------------- */
/* Static class maps                                                           */
/* -------------------------------------------------------------------------- */

/** Container background / border per variant. Foreground colour is separate. */
const buttonVariants = cva('relative flex min-w-0 flex-row rounded-button', {
  variants: {
    variant: {
      default: 'bg-buttons-primary',
      destructive: 'bg-semantic-error',
      outline: 'border border-border-strong bg-transparent',
      secondary: 'border border-border-strong bg-buttons-secondary',
      ghost: 'bg-transparent',
      link: 'bg-transparent',
      custom: '',
    },
    size: {
      xs: 'min-h-control-compact px-2 py-1',
      sm: 'min-h-control-compact px-3 py-2',
      md: 'min-h-control px-4 py-3',
      lg: 'min-h-control-large px-6 py-4',
      'icon-xs': 'h-control-compact w-control-compact p-1',
      'icon-sm': 'h-control-compact w-control-compact p-2',
      'icon-md': 'h-control w-control p-3',
      'icon-lg': 'h-control-large w-control-large p-4',
      custom: '',
    },
  },
  defaultVariants: { variant: 'default', size: 'md' },
});

/** Foreground colour shared by label text and icon, per variant. */
const foregroundColor: Record<ButtonVariant, string> = {
  default: 'text-text-on-accent',
  destructive: 'text-neutrals-white',
  outline: 'text-text-primary',
  secondary: 'text-text-primary',
  ghost: 'text-text-highlighted-text',
  link: 'text-text-link',
  custom: '',
};

const buttonTextClass =
  'font-mulish-bold text-mobile-button-text leading-[150%]';
const largeButtonTextClass =
  'font-mulish-bold text-mobile-button-text leading-[150%]';

/** Label typography per size. `icon-*`/`custom` render no label. */
const labelTextClass: Record<ButtonSize, string> = {
  xs: buttonTextClass,
  sm: buttonTextClass,
  md: buttonTextClass,
  lg: largeButtonTextClass,
  'icon-xs': '',
  'icon-sm': '',
  'icon-md': '',
  'icon-lg': '',
  custom: '',
};

/** Lucide icon pixel size per button size. */
const iconPxSize: Record<ButtonSize, number> = {
  xs: 14,
  sm: 16,
  md: 18,
  lg: 20,
  'icon-xs': 14,
  'icon-sm': 16,
  'icon-md': 18,
  'icon-lg': 20,
  custom: 18,
};

const justifyClass: Record<ButtonJustify, string> = {
  center: 'justify-center',
  start: 'justify-start',
  end: 'justify-end',
};

const alignClass: Record<ButtonAlign, string> = {
  center: 'items-center',
  start: 'items-start',
  end: 'items-end',
};

/* -------------------------------------------------------------------------- */
/* Dynamic sizing (rem → arbitrary utilities)                                  */
/* -------------------------------------------------------------------------- */

function axisClasses(
  axis: 'w' | 'h',
  sizeStyle: ButtonSizeStyle,
  value: number | undefined,
): string {
  switch (sizeStyle) {
    case 'fill':
      return value != null
        ? `${axis}-full max-${axis}-[${value}rem]`
        : `${axis}-full`;
    case 'fit':
      return value != null
        ? `${axis}-fit min-${axis}-[${value}rem]`
        : `${axis}-fit`;
    case 'fixed':
      // `width`/`height` is required here; fall back to fit if it is missing.
      return value != null ? `${axis}-[${value}rem]` : `${axis}-fit`;
  }
}

/* -------------------------------------------------------------------------- */
/* Component                                                                   */
/* -------------------------------------------------------------------------- */

export function Button({
  variant = 'default',
  status = 'default',
  size = 'md',
  icon,
  iconPosition = 'right',
  iconClassName,
  justify = 'center',
  align = 'center',
  gap,
  widthStyle = 'fit',
  width,
  heightStyle = 'fit',
  height,
  className,
  textClassName,
  children,
  accessibilityRole = 'button',
  onPress,
  ...pressableProps
}: ButtonProps) {
  const isLoading = status === 'loading';
  const isDisabled = status === 'disabled' || isLoading;

  const gapClass = gap != null ? `gap-[${gap}rem]` : 'gap-2';
  const iconColorClass = cn(foregroundColor[variant], iconClassName);
  const iconSize = iconPxSize[size];

  const spin = useSharedValue(0);
  useEffect(() => {
    if (!isLoading) {
      spin.value = 0;
      return;
    }
    spin.value = withRepeat(
      withTiming(1, { duration: 800, easing: Easing.linear }),
      -1,
      false,
    );
  }, [isLoading, spin]);

  const spinnerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value * 360}deg` }],
  }));

  // Loading forces a spinning LoaderCircle in the right slot and strips icons.
  // Disabled strips icons entirely. Otherwise render the requested icon.
  const spinner = isLoading ? (
    <Animated.View
      className="shrink-0"
      pointerEvents="none"
      style={spinnerStyle}
    >
      <NativeWindLucideIcon
        className={cn('shrink-0', iconColorClass)}
        icon={LoaderCircle}
        size={iconSize}
      />
    </Animated.View>
  ) : null;

  const userIcon =
    icon && !isDisabled ? (
      <NativeWindLucideIcon
        className={iconColorClass}
        icon={icon}
        size={iconSize}
      />
    ) : null;

  const leftIcon = userIcon && iconPosition === 'left' ? userIcon : null;
  const rightIcon = spinner ?? (iconPosition === 'right' ? userIcon : null);
  const isTextLike = (value: ReactNode) =>
    typeof value === 'string' || typeof value === 'number';
  const childrenAreText =
    isTextLike(children) ||
    (Array.isArray(children) &&
      children.length > 0 &&
      children.every(isTextLike));

  const label = childrenAreText ? (
    <Text
      className={cn(
        labelTextClass[size],
        foregroundColor[variant],
        variant === 'link' && 'underline',
        'min-w-0 shrink text-center',
        textClassName,
      )}
    >
      {typeof children === 'string' ? (
        <Numerals className="font-mulish-bold">{children}</Numerals>
      ) : (
        children
      )}
    </Text>
  ) : (
    children
  );

  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ disabled: isDisabled, busy: isLoading }}
      className={cn(
        buttonVariants({ variant, size }),
        justifyClass[justify],
        alignClass[align],
        gapClass,
        axisClasses('w', widthStyle, width),
        axisClasses('h', heightStyle, height),
        status === 'disabled' && 'opacity-50',
        !isDisabled && 'active:opacity-90',
        className,
      )}
      disabled={isDisabled}
      onPress={onPress}
      {...pressableProps}
    >
      {leftIcon}
      {label}
      {rightIcon}
    </Pressable>
  );
}
