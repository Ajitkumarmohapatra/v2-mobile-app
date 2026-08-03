import { cva } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react-native';
import { memo, useEffect, type ReactNode } from 'react';
import { I18nManager, Pressable, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { cn } from '@/lib/utils';

import { NativeWindLucideIcon } from '../nativewind-lucide-icon';

export type BadgeVariant =
  | 'default'
  | 'secondary'
  | 'destructive'
  | 'outline'
  | 'ghost'
  | 'link'
  | 'success'
  | 'warning'
  | 'info'
  | 'custom';

export type BadgeSize =
  | 'xs'
  | 'sm'
  | 'md'
  | 'lg'
  | 'icon-xs'
  | 'icon-sm'
  | 'icon-md'
  | 'icon-lg'
  | 'custom';

export type BadgeShape = 'rounded' | 'pill' | 'square' | 'custom';
export type BadgeStatus = 'default' | 'loading' | 'disabled';
export type BadgeIconPosition = 'left' | 'right';
export type BadgeDir = 'ltr' | 'rtl' | 'auto';

export interface BadgeProps {
  children?: ReactNode;
  variant?: BadgeVariant;
  size?: BadgeSize;
  shape?: BadgeShape;
  status?: BadgeStatus;
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  iconPosition?: BadgeIconPosition;
  hideIconWhenDisabled?: boolean;
  hideTextWhenLoading?: boolean;
  dot?: boolean;
  dotPosition?: BadgeIconPosition;
  onPress?: () => void;
  pressable?: boolean;
  className?: string;
  textClassName?: string;
  iconClassName?: string;
  loaderClassName?: string;
  dir?: BadgeDir;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

const badgeRootVariants = cva(
  'relative flex w-fit flex-row items-center justify-center overflow-hidden',
  {
    variants: {
      variant: {
        default: 'border border-transparent bg-brand-accent',
        secondary: 'border border-border-subtle bg-bg-chip',
        destructive: 'border border-transparent bg-semantic-error',
        outline: 'border border-border bg-transparent',
        ghost: 'border border-transparent bg-transparent',
        link: 'border border-transparent bg-transparent',
        success: 'border border-transparent bg-semantic-succ-bg',
        warning: 'border border-transparent bg-semantic-warn-bg',
        info: 'border border-transparent bg-semantic-info-bg',
        custom: '',
      },
      size: {
        xs: 'gap-space-4 px-space-8 py-space-4',
        sm: 'gap-space-4 px-space-8 py-space-4',
        md: 'gap-space-4 px-space-12 py-space-8',
        lg: 'gap-space-8 px-space-16 py-space-8',
        'icon-xs': 'p-space-4',
        'icon-sm': 'p-space-4',
        'icon-md': 'p-space-8',
        'icon-lg': 'p-space-12',
        custom: '',
      },
      shape: {
        rounded: 'rounded-input',
        pill: 'rounded-full',
        square: 'rounded-none',
        custom: '',
      },
      status: {
        default: '',
        loading: '',
        disabled: 'opacity-50',
      },
      interactive: {
        true: 'active:opacity-80',
        false: '',
      },
      iconOnly: {
        true: 'justify-center',
        false: '',
      },
    },
    compoundVariants: [
      {
        variant: 'link',
        size: ['xs', 'sm', 'md', 'lg'],
        className: 'px-space-4 py-space-4',
      },
      {
        status: 'loading',
        interactive: true,
        className: 'active:opacity-100',
      },
      {
        status: 'disabled',
        interactive: true,
        className: 'active:opacity-50',
      },
    ],
    defaultVariants: {
      variant: 'default',
      size: 'md',
      shape: 'pill',
      status: 'default',
      interactive: false,
      iconOnly: false,
    },
  },
);

const badgeTextVariants = cva('font-mulish-bold', {
  variants: {
    variant: {
      default: 'text-text-on-accent',
      secondary: 'text-text-secondary',
      destructive: 'text-neutrals-white',
      outline: 'text-text-primary',
      ghost: 'text-text-primary',
      link: 'text-text-link underline',
      success: 'text-semantic-success',
      warning: 'text-semantic-warning',
      info: 'text-semantic-info',
      custom: '',
    },
    size: {
      xs: 'text-mobile-tertiary-text leading-[150%]',
      sm: 'text-mobile-secondary-text leading-[150%]',
      md: 'text-mobile-body-text leading-[150%]',
      lg: 'text-mobile-heading-3 leading-[150%]',
      'icon-xs': '',
      'icon-sm': '',
      'icon-md': '',
      'icon-lg': '',
      custom: '',
    },
    status: {
      default: '',
      loading: '',
      disabled: '',
    },
  },
  defaultVariants: {
    variant: 'default',
    size: 'md',
    status: 'default',
  },
});

const iconColorClass: Record<BadgeVariant, string> = {
  default: 'text-text-on-accent',
  secondary: 'text-text-secondary',
  destructive: 'text-neutrals-white',
  outline: 'text-text-primary',
  ghost: 'text-text-primary',
  link: 'text-text-link',
  success: 'text-semantic-success',
  warning: 'text-semantic-warning',
  info: 'text-semantic-info',
  custom: '',
};

const dotClass: Record<BadgeVariant, string> = {
  default: 'bg-text-on-accent',
  secondary: 'bg-text-secondary',
  destructive: 'bg-neutrals-white',
  outline: 'bg-text-primary',
  ghost: 'bg-text-primary',
  link: 'bg-text-link',
  success: 'bg-semantic-success',
  warning: 'bg-semantic-warning',
  info: 'bg-semantic-info',
  custom: '',
};

const iconSlotSizeClass: Record<BadgeSize, string> = {
  xs: 'h-space-12 w-space-12',
  sm: 'h-space-12 w-space-12',
  md: 'h-space-16 w-space-16',
  lg: 'h-space-16 w-space-16',
  'icon-xs': 'h-space-12 w-space-12',
  'icon-sm': 'h-space-16 w-space-16',
  'icon-md': 'h-space-24 w-space-24',
  'icon-lg': 'h-space-32 w-space-32',
  custom: '',
};

const iconPxSize: Record<BadgeSize, number> = {
  xs: 12,
  sm: 12,
  md: 16,
  lg: 16,
  'icon-xs': 12,
  'icon-sm': 16,
  'icon-md': 24,
  'icon-lg': 32,
  custom: 16,
};

function isRtlDirection(dir: BadgeDir) {
  return dir === 'rtl' || (dir === 'auto' && I18nManager.isRTL);
}

function isPositionStart(position: BadgeIconPosition, isRtl: boolean) {
  return position === 'left' ? !isRtl : isRtl;
}

function hasRenderableChild(children: ReactNode) {
  if (children == null || typeof children === 'boolean') return false;
  if (typeof children === 'string') return children.length > 0;
  return true;
}

function getTextAccessibilityLabel(children: ReactNode) {
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children);
  }

  return undefined;
}

function BadgeComponent({
  children,
  variant = 'default',
  size = 'md',
  shape = 'pill',
  status = 'default',
  loading = false,
  disabled = false,
  icon,
  iconPosition = 'left',
  hideIconWhenDisabled = false,
  hideTextWhenLoading = false,
  dot = false,
  dotPosition = 'left',
  onPress,
  pressable = false,
  className,
  textClassName,
  iconClassName,
  loaderClassName,
  dir = 'auto',
  accessibilityLabel,
  accessibilityHint,
  testID,
}: BadgeProps) {
  const resolvedStatus: BadgeStatus = loading
    ? 'loading'
    : disabled
      ? 'disabled'
      : status;
  const isLoading = resolvedStatus === 'loading';
  const isDisabled = resolvedStatus === 'disabled';
  const isIconOnly = size.startsWith('icon-');
  const isRtl = isRtlDirection(dir);
  const interactive = Boolean(onPress || pressable);
  const blocked = isDisabled || isLoading;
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

  const shouldRenderIcon =
    icon != null && !isLoading && !(isDisabled && hideIconWhenDisabled);
  const shouldRenderText =
    !isIconOnly &&
    hasRenderableChild(children) &&
    !(isLoading && hideTextWhenLoading);
  const shouldRenderDot = dot && icon == null && !isLoading && !isIconOnly;

  const loaderSlot = isLoading ? (
    <View
      className={cn(
        'flex items-center justify-center',
        iconSlotSizeClass[size],
        loaderClassName,
      )}
      pointerEvents="none"
    >
      <Animated.View pointerEvents="none" style={spinnerStyle}>
        <NativeWindLucideIcon
          className={cn(iconColorClass[variant], loaderClassName)}
          icon={LoaderCircle}
          size={iconPxSize[size]}
        />
      </Animated.View>
    </View>
  ) : null;

  const iconSlot = shouldRenderIcon ? (
    <View
      className={cn(
        'flex items-center justify-center',
        iconSlotSizeClass[size],
        iconClassName,
      )}
      pointerEvents="none"
    >
      {icon}
    </View>
  ) : null;

  const dotSlot = shouldRenderDot ? (
    <View
      className={cn('h-space-8 w-space-8 rounded-full', dotClass[variant])}
      pointerEvents="none"
    />
  ) : null;

  const textSlot = !shouldRenderText ? null : typeof children === 'string' ||
    typeof children === 'number' ? (
    <Text
      className={cn(
        badgeTextVariants({ variant, size, status: resolvedStatus }),
        textClassName,
      )}
    >
      {children}
    </Text>
  ) : (
    children
  );

  const leadingIconSlot = loaderSlot ?? iconSlot;
  const iconStarts = isPositionStart(iconPosition, isRtl);
  const dotStarts = isPositionStart(dotPosition, isRtl);

  if (!leadingIconSlot && !dotSlot && !textSlot) return null;

  const content = (
    <>
      {dotStarts ? dotSlot : null}
      {iconStarts ? leadingIconSlot : null}
      {textSlot}
      {iconStarts ? null : leadingIconSlot}
      {dotStarts ? null : dotSlot}
    </>
  );

  const rootClassName = cn(
    badgeRootVariants({
      variant,
      size,
      shape,
      status: resolvedStatus,
      interactive: interactive && !blocked,
      iconOnly: isIconOnly,
    }),
    className,
  );

  const resolvedAccessibilityLabel =
    accessibilityLabel ?? getTextAccessibilityLabel(children);
  const accessibilityState =
    isDisabled || isLoading
      ? { disabled: isDisabled, busy: isLoading }
      : undefined;

  if (interactive) {
    return (
      <Pressable
        accessibilityHint={accessibilityHint}
        accessibilityLabel={resolvedAccessibilityLabel}
        accessibilityRole="button"
        accessibilityState={accessibilityState}
        className={rootClassName}
        disabled={blocked}
        onPress={blocked ? undefined : onPress}
        testID={testID}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View
      accessibilityHint={accessibilityHint}
      accessibilityLabel={resolvedAccessibilityLabel}
      accessibilityState={accessibilityState}
      className={rootClassName}
      testID={testID}
    >
      {content}
    </View>
  );
}

export const Badge = memo(BadgeComponent);
