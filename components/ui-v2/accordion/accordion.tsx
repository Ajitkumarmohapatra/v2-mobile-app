import { cva, type VariantProps } from 'class-variance-authority';
import { ChevronDown } from 'lucide-react-native';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  I18nManager,
  Pressable,
  ScrollView,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';

import { NativeWindLucideIcon } from '../nativewind-lucide-icon';

/* -------------------------------------------------------------------------- */
/* Tokens                                                                      */
/* -------------------------------------------------------------------------- */

export type AccordionVariant =
  'default' | 'bordered' | 'card' | 'ghost' | 'custom';
export type AccordionSize = 'sm' | 'md' | 'lg' | 'custom';
export type AccordionAnimation = 'height' | 'fade' | 'height-fade' | 'none';
export type AccordionAnimationDuration = 'fast' | 'normal' | 'slow';
export type AccordionDir = 'ltr' | 'rtl' | 'auto';
export type AccordionIconPosition = 'left' | 'right';

const DURATIONS: Record<AccordionAnimationDuration, number> = {
  fast: 150,
  normal: 250,
  slow: 350,
};

const ICON_PX: Record<AccordionSize, number> = {
  sm: 16,
  md: 20,
  lg: 24,
  custom: 20,
};

const rootVariants = cva('relative flex w-full flex-col', {
  variants: {
    variant: {
      default: '',
      bordered: 'overflow-hidden rounded-large-card border border-border',
      card: 'gap-space-8',
      ghost: '',
      custom: '',
    },
  },
  defaultVariants: { variant: 'default' },
});

const itemVariants = cva('relative flex w-full flex-col', {
  variants: {
    variant: {
      default: 'border-b border-border',
      bordered: 'border-b border-border',
      card: 'overflow-hidden rounded-large-card border border-border bg-bg-card',
      ghost: '',
      custom: '',
    },
  },
  defaultVariants: { variant: 'default' },
});

const triggerVariants = cva(
  'relative flex w-full flex-row items-center justify-between gap-space-8',
  {
    variants: {
      size: {
        sm: 'py-space-8 px-space-12',
        md: 'py-space-12 px-space-16',
        lg: 'py-space-16 px-space-16',
        custom: '',
      },
    },
    defaultVariants: { size: 'md' },
  },
);

const triggerTextClass: Record<AccordionSize, string> = {
  sm: cn(textStyleClassName(mobileTextStyles.body), 'font-mulish-bold'),
  md: textStyleClassName(mobileTextStyles.h3),
  lg: textStyleClassName(mobileTextStyles.h2),
  custom: '',
};

const contentPadClass: Record<AccordionSize, string> = {
  sm: 'px-space-12 pb-space-8',
  md: 'px-space-16 pb-space-12',
  lg: 'px-space-16 pb-space-16',
  custom: '',
};

/* -------------------------------------------------------------------------- */
/* Context                                                                     */
/* -------------------------------------------------------------------------- */

interface AccordionContextValue {
  isOpen: (value: string) => boolean;
  toggle: (value: string) => void;
  disabled: boolean;
  size: AccordionSize;
  variant: AccordionVariant;
  animation: AccordionAnimation;
  durationMs: number;
  keepMounted: boolean;
  isRtl: boolean;
  itemClassName?: string;
  triggerClassName?: string;
  contentClassName?: string;
}

const AccordionContext = createContext<AccordionContextValue | null>(null);

function useAccordion(): AccordionContextValue {
  const ctx = useContext(AccordionContext);
  if (!ctx) {
    throw new Error('Accordion.* components must be used within <Accordion>.');
  }
  return ctx;
}

interface AccordionItemContextValue {
  value: string;
  open: boolean;
  disabled: boolean;
}

const AccordionItemContext = createContext<AccordionItemContextValue | null>(
  null,
);

function useAccordionItem(): AccordionItemContextValue {
  const ctx = useContext(AccordionItemContext);
  if (!ctx) {
    throw new Error(
      'AccordionTrigger and AccordionContent must be used within <AccordionItem>.',
    );
  }
  return ctx;
}

/* -------------------------------------------------------------------------- */
/* Accordion (root)                                                            */
/* -------------------------------------------------------------------------- */

export interface AccordionProps extends VariantProps<typeof rootVariants> {
  /** Controlled open values. When set, the accordion is controlled. */
  value?: string[];
  /** Uncontrolled initial open values. Default `[]`. */
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  /** Allow multiple open items. Default `false`. */
  multiple?: boolean;
  /** Disable every trigger. Default `false`. */
  disabled?: boolean;
  /** Allow closing the open item(s). Default `true`. */
  collapsible?: boolean;
  /** Keep closed content mounted (collapsed). Default `false`. */
  keepMounted?: boolean;
  size?: AccordionSize;
  animation?: AccordionAnimation;
  animationDuration?: AccordionAnimationDuration;
  dir?: AccordionDir;
  className?: string;
  itemClassName?: string;
  triggerClassName?: string;
  contentClassName?: string;
  children: ReactNode;
  testID?: string;
}

export function Accordion({
  value,
  defaultValue = [],
  onValueChange,
  multiple = false,
  disabled = false,
  collapsible = true,
  keepMounted = false,
  variant = 'default',
  size = 'md',
  animation = 'height-fade',
  animationDuration = 'normal',
  dir = 'auto',
  className,
  itemClassName,
  triggerClassName,
  contentClassName,
  children,
  testID,
}: AccordionProps) {
  const isControlled = value !== undefined;
  const [internal, setInternal] = useState<string[]>(defaultValue);
  const openValues = isControlled ? value : internal;

  const commit = useCallback(
    (next: string[]) => {
      if (!isControlled) setInternal(next);
      onValueChange?.(next);
    },
    [isControlled, onValueChange],
  );

  const isOpen = useCallback(
    (v: string) => openValues.includes(v),
    [openValues],
  );

  const toggle = useCallback(
    (v: string) => {
      const open = openValues.includes(v);
      let next: string[];
      if (multiple) {
        if (open) {
          if (!collapsible && openValues.length === 1) return; // keep last open
          next = openValues.filter((x) => x !== v);
        } else {
          next = [...openValues, v];
        }
      } else if (open) {
        if (!collapsible) return; // can't close the only item
        next = [];
      } else {
        next = [v];
      }
      commit(next);
    },
    [openValues, multiple, collapsible, commit],
  );

  const isRtl = dir === 'rtl' || (dir === 'auto' && I18nManager.isRTL);

  const ctx: AccordionContextValue = {
    isOpen,
    toggle,
    disabled,
    size,
    variant: variant ?? 'default',
    animation,
    durationMs: DURATIONS[animationDuration],
    keepMounted,
    isRtl,
    itemClassName,
    triggerClassName,
    contentClassName,
  };

  return (
    <AccordionContext.Provider value={ctx}>
      <View
        className={cn(rootVariants({ variant }), className)}
        testID={testID}
      >
        {children}
      </View>
    </AccordionContext.Provider>
  );
}

/* -------------------------------------------------------------------------- */
/* AccordionItem                                                               */
/* -------------------------------------------------------------------------- */

export interface AccordionItemProps {
  value: string;
  disabled?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  children: ReactNode;
  testID?: string;
}

export function AccordionItem({
  value,
  disabled = false,
  onOpenChange,
  className,
  children,
  testID,
}: AccordionItemProps) {
  const {
    isOpen,
    disabled: rootDisabled,
    variant,
    itemClassName,
  } = useAccordion();
  const open = isOpen(value);
  const itemDisabled = rootDisabled || disabled;

  // Fire per-item callback only on real changes (skip mount).
  const prevOpen = useRef(open);
  useEffect(() => {
    if (prevOpen.current !== open) {
      prevOpen.current = open;
      onOpenChange?.(open);
    }
  }, [open, onOpenChange]);

  const itemCtx: AccordionItemContextValue = {
    value,
    open,
    disabled: itemDisabled,
  };

  return (
    <AccordionItemContext.Provider value={itemCtx}>
      <View
        className={cn(itemVariants({ variant }), itemClassName, className)}
        testID={testID}
      >
        {children}
      </View>
    </AccordionItemContext.Provider>
  );
}

/* -------------------------------------------------------------------------- */
/* AccordionTrigger                                                            */
/* -------------------------------------------------------------------------- */

export interface AccordionTriggerProps {
  children: ReactNode;
  className?: string;
  textClassName?: string;
  icon?: ReactNode;
  iconPosition?: AccordionIconPosition;
  hideIcon?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  onPress?: () => void;
  testID?: string;
}

export function AccordionTrigger({
  children,
  className,
  textClassName,
  icon,
  iconPosition = 'right',
  hideIcon = false,
  disabled: triggerDisabled = false,
  accessibilityLabel,
  accessibilityHint,
  onPress,
  testID,
}: AccordionTriggerProps) {
  const {
    toggle,
    size,
    durationMs,
    animation,
    isRtl,
    triggerClassName,
    variant,
  } = useAccordion();
  const { value, open, disabled: itemDisabled } = useAccordionItem();
  const disabled = itemDisabled || triggerDisabled;

  // BM Design card FAQ (`5723:21017`) — question rows use Mobile/Body Text.
  const resolvedTriggerTextClass =
    variant === 'card'
      ? textStyleClassName(mobileTextStyles.body)
      : triggerTextClass[size];

  // Icon rotation (animated-style exception; visuals stay in className).
  const rotation = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    const target = open ? 1 : 0;
    rotation.value =
      animation === 'none'
        ? target
        : withTiming(target, { duration: durationMs });
  }, [open, animation, durationMs, rotation]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value * 180}deg` }],
  }));

  const handlePress = () => {
    if (disabled) return;
    toggle(value);
    onPress?.();
  };

  const iconNode = hideIcon ? null : (
    <Animated.View pointerEvents="none" style={iconStyle}>
      {icon ?? (
        <NativeWindLucideIcon
          className="text-text-secondary"
          icon={ChevronDown}
          size={ICON_PX[size]}
        />
      )}
    </Animated.View>
  );

  const label =
    typeof children === 'string' ? (
      <Text
        className={cn(
          resolvedTriggerTextClass,
          'text-text-primary',
          textClassName,
        )}
      >
        {children}
      </Text>
    ) : (
      children
    );

  // RTL flips which side the icon sits on.
  const iconOnLeft = iconPosition === 'left' ? !isRtl : isRtl;

  const resolvedLabel =
    accessibilityLabel ?? (typeof children === 'string' ? children : undefined);

  return (
    <Pressable
      accessibilityHint={
        accessibilityHint ?? (open ? 'Collapses section' : 'Expands section')
      }
      accessibilityLabel={resolvedLabel}
      accessibilityRole="button"
      accessibilityState={{ expanded: open, disabled }}
      className={cn(
        triggerVariants({ size }),
        disabled && 'opacity-50',
        triggerClassName,
        className,
      )}
      disabled={disabled}
      testID={testID}
      onPress={handlePress}
    >
      {iconOnLeft ? iconNode : null}
      {label}
      {iconOnLeft ? null : iconNode}
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* AccordionContent                                                            */
/* -------------------------------------------------------------------------- */

export interface AccordionContentProps {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  forceMount?: boolean;
  scrollable?: boolean;
  testID?: string;
}

export function AccordionContent({
  children,
  className,
  innerClassName,
  forceMount = false,
  scrollable = false,
  testID,
}: AccordionContentProps) {
  const { open } = useAccordionItem();
  const { animation, durationMs, keepMounted, size, contentClassName } =
    useAccordion();

  const persist = keepMounted || forceMount;
  const useHeightAnim = animation === 'height' || animation === 'height-fade';
  const useFadeAnim = animation === 'fade' || animation === 'height-fade';

  const measuredHeight = useSharedValue(0);
  const heightProgress = useSharedValue(open ? 1 : 0);
  const opacityProgress = useSharedValue(open ? 1 : 0);
  const [mounted, setMounted] = useState(open || persist);

  useEffect(() => {
    const target = open ? 1 : 0;
    heightProgress.value = useHeightAnim
      ? withTiming(target, { duration: durationMs })
      : target;
    opacityProgress.value = useFadeAnim
      ? withTiming(target, { duration: durationMs })
      : target;

    if (open) {
      setMounted(true);
      return;
    }
    if (persist) return;
    const delay = useHeightAnim || useFadeAnim ? durationMs + 30 : 0;
    const timer = setTimeout(() => setMounted(false), delay);
    return () => clearTimeout(timer);
  }, [
    open,
    persist,
    useHeightAnim,
    useFadeAnim,
    durationMs,
    heightProgress,
    opacityProgress,
  ]);

  const animatedStyle = useAnimatedStyle(() => ({
    // `undefined` height before measurement → natural height, no first-frame
    // flash. Height always collapses to 0 when closed so it takes no space.
    height:
      measuredHeight.value > 0
        ? heightProgress.value * measuredHeight.value
        : undefined,
    opacity: useFadeAnim ? opacityProgress.value : 1,
  }));

  const onInnerLayout = (e: LayoutChangeEvent) => {
    measuredHeight.value = e.nativeEvent.layout.height;
  };

  if (!mounted) return null;

  const inner = (
    <View
      className={cn(
        'w-full',
        contentPadClass[size],
        contentClassName,
        innerClassName,
      )}
      onLayout={onInnerLayout}
    >
      {children}
    </View>
  );

  return (
    <Animated.View
      className={cn('w-full overflow-hidden', className)}
      style={animatedStyle}
      testID={testID}
    >
      {scrollable ? (
        <ScrollView
          className="w-full"
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
        >
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
    </Animated.View>
  );
}
