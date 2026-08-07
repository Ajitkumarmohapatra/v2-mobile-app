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
  Animated,
  Easing,
  I18nManager,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  Text,
  UIManager,
  View,
  type ViewStyle,
} from 'react-native';

import { cn } from '@/lib/utils';

import { NativeWindLucideIcon } from '../nativewind-lucide-icon';
import { Numerals } from '../numerals';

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

/** Resting style for closed content that is still mounted (`keepMounted`). */
const COLLAPSED_STYLE: ViewStyle = { height: 0 };

// Old-architecture Android needs LayoutAnimation switched on explicitly.
if (
  Platform.OS === 'android' &&
  !('nativeFabricUIManager' in globalThis) &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const ICON_PX: Record<AccordionSize, number> = {
  sm: 16,
  md: 20,
  lg: 24,
  custom: 20,
};

// `gap-1` lives on the base so every variant spaces its items identically.
const rootVariants = cva('relative flex w-full flex-col gap-1 rounded-lg', {
  variants: {
    variant: {
      default: '',
      bordered: 'overflow-hidden border border-border',
      card: '',
      ghost: '',
      custom: '',
    },
  },
  defaultVariants: { variant: 'default' },
});

// `border border-transparent` on the base reserves the ring in every state, so
// opening an item recolours it instead of adding 1px and shifting the layout.
// `overflow-hidden` keeps the expanded content clipped to the same radius.
const itemVariants = cva(
  'relative flex w-full flex-col overflow-hidden rounded-lg border border-transparent bg-bg-card',
  {
    variants: {
      variant: {
        // Closed rows are borderless; the ring only appears while expanded.
        default: '',
        bordered: '',
        card: 'border-border',
        ghost: '',
        custom: '',
      },
      // Expanded items highlight their edge (BM Design: open FAQ card).
      open: { true: '', false: '' },
    },
    compoundVariants: [
      { variant: 'default', open: true, class: 'border-border-focus' },
      { variant: 'bordered', open: true, class: 'border-border-focus' },
      { variant: 'card', open: true, class: 'border-border-focus' },
    ],
    defaultVariants: { variant: 'default', open: false },
  },
);

const triggerVariants = cva(
  'relative flex w-full flex-row items-center justify-between gap-1',
  {
    variants: {
      size: {
        sm: 'px-3 py-2',
        md: 'px-4 py-3',
        lg: 'px-4 py-4',
        custom: '',
      },
    },
    defaultVariants: { size: 'md' },
  },
);

const triggerTextClass: Record<AccordionSize, string> = {
  sm: cn(
    'font-mulish text-mobile-body-text leading-[150%]',
    'font-mulish-bold',
  ),
  md: 'font-mulish-bold text-mobile-heading-3 leading-[150%]',
  lg: 'font-mulish-medium text-mobile-heading-2 leading-[130%]',
  custom: '',
};

const contentPadClass: Record<AccordionSize, string> = {
  sm: 'px-3 pb-2',
  md: 'px-4 pb-3',
  lg: 'px-4 pb-4',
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
  openItemClassName?: string;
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
  /** Extra classes applied to an item while it is expanded. */
  openItemClassName?: string;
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
  openItemClassName,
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

  const durationMs = DURATIONS[animationDuration];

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
      // Configured before the state change so it animates this same commit.
      if (animation !== 'none') {
        LayoutAnimation.configureNext({
          duration: durationMs,
          update: { type: LayoutAnimation.Types.easeInEaseOut },
          create: {
            type: LayoutAnimation.Types.easeInEaseOut,
            property: LayoutAnimation.Properties.opacity,
          },
          delete: {
            type: LayoutAnimation.Types.easeInEaseOut,
            property: LayoutAnimation.Properties.opacity,
          },
        });
      }
      commit(next);
    },
    [openValues, multiple, collapsible, commit, animation, durationMs],
  );

  const isRtl = dir === 'rtl' || (dir === 'auto' && I18nManager.isRTL);

  const ctx: AccordionContextValue = {
    isOpen,
    toggle,
    disabled,
    size,
    variant: variant ?? 'default',
    animation,
    durationMs,
    keepMounted,
    isRtl,
    itemClassName,
    openItemClassName,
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
  /** Extra classes applied while this item is expanded. */
  openClassName?: string;
  children: ReactNode;
  testID?: string;
}

export function AccordionItem({
  value,
  disabled = false,
  onOpenChange,
  className,
  openClassName,
  children,
  testID,
}: AccordionItemProps) {
  const {
    isOpen,
    disabled: rootDisabled,
    variant,
    itemClassName,
    openItemClassName,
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
        className={cn(
          itemVariants({ variant, open }),
          itemClassName,
          className,
          open && (openClassName ?? openItemClassName),
        )}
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
      ? 'font-mulish text-mobile-body-text leading-[150%]'
      : triggerTextClass[size];

  // Icon rotation (animated-style exception; visuals stay in className).
  const rotation = useRef(new Animated.Value(open ? 1 : 0)).current;
  useEffect(() => {
    const toValue = open ? 1 : 0;
    if (animation === 'none') {
      rotation.setValue(toValue);
      return;
    }
    const timing = Animated.timing(rotation, {
      toValue,
      duration: durationMs,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    });
    timing.start();
    return () => timing.stop();
  }, [open, animation, durationMs, rotation]);

  const iconStyle = {
    transform: [
      {
        rotate: rotation.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', '180deg'],
        }),
      },
    ],
  };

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

  const label = (
    <View className="min-w-0 flex-1">
      {typeof children === 'string' ? (
        <Text
          className={cn(
            resolvedTriggerTextClass,
            'text-text-primary',
            textClassName,
          )}
        >
          <Numerals>{children}</Numerals>
        </Text>
      ) : (
        children
      )}
    </View>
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
  const { keepMounted, size, contentClassName } = useAccordion();

  const persist = keepMounted || forceMount;

  // Visibility is derived from `open` alone — never from an animated value, so
  // a stalled or dropped animation driver can never strand content invisible.
  // The expand/collapse transition is scheduled by the root's toggle.
  if (!open && !persist) return null;

  const inner = (
    <View
      className={cn(
        'w-full',
        contentPadClass[size],
        contentClassName,
        innerClassName,
      )}
    >
      {children}
    </View>
  );

  // `keepMounted` content stays in the tree but must not occupy space.
  const collapsed = !open;

  return (
    <View
      className={cn('w-full overflow-hidden', className)}
      style={collapsed ? COLLAPSED_STYLE : undefined}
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
    </View>
  );
}
