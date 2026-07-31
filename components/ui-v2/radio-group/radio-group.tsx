import { cva } from 'class-variance-authority';
import { Check } from 'lucide-react-native';
import {
  Children,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { I18nManager, Pressable, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useHaptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';

import { NativeWindLucideIcon } from '../nativewind-lucide-icon';

/* -------------------------------------------------------------------------- */
/* Types                                                                       */
/* -------------------------------------------------------------------------- */

export type RadioGroupOrientation = 'vertical' | 'horizontal';
export type RadioGroupVariant =
  'default' | 'card' | 'outline' | 'ghost' | 'button' | 'custom';
export type RadioGroupSize = 'sm' | 'md' | 'lg' | 'custom';
export type RadioGroupRadioPosition =
  | 'left-center'
  | 'right-center'
  | 'left-top'
  | 'right-top'
  | 'left-bottom'
  | 'right-bottom';
export type RadioGroupIndicator = 'dot' | 'check' | 'ring' | 'custom';
export type RadioGroupGap = 'none' | 'sm' | 'md' | 'lg' | 'custom';
export type RadioGroupAnimation = 'scale' | 'fade' | 'scale-fade' | 'none';
export type RadioGroupAnimationDuration = 'fast' | 'normal' | 'slow';
export type RadioGroupDir = 'ltr' | 'rtl' | 'auto';

export interface RadioGroupProps {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  invalid?: boolean;
  orientation?: RadioGroupOrientation;
  variant?: RadioGroupVariant;
  size?: RadioGroupSize;
  radioPosition?: RadioGroupRadioPosition;
  indicator?: RadioGroupIndicator;
  selectedIcon?: ReactNode;
  unselectedIcon?: ReactNode;
  itemClassName?: string;
  controlClassName?: string;
  indicatorClassName?: string;
  textClassName?: string;
  className?: string;
  gap?: RadioGroupGap;
  animation?: RadioGroupAnimation;
  animationDuration?: RadioGroupAnimationDuration;
  dir?: RadioGroupDir;
  name?: string;
  /** Selection haptic when a different option is picked. Default `true`. */
  haptic?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  children: ReactNode;
}

export interface RadioGroupItemProps {
  value: string;
  children: ReactNode;
  disabled?: boolean;
  radioPosition?: RadioGroupRadioPosition;
  selectedIcon?: ReactNode;
  unselectedIcon?: ReactNode;
  className?: string;
  contentClassName?: string;
  controlClassName?: string;
  indicatorClassName?: string;
  textClassName?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

interface RadioGroupContextValue {
  selectedValue: string | undefined;
  selectValue: (value: string) => boolean;
  disabled: boolean;
  readOnly: boolean;
  required: boolean;
  invalid: boolean;
  variant: RadioGroupVariant;
  size: RadioGroupSize;
  radioPosition: RadioGroupRadioPosition;
  indicator: RadioGroupIndicator;
  animation: RadioGroupAnimation;
  durationMs: number;
  isRtl: boolean;
  selectedIcon?: ReactNode;
  unselectedIcon?: ReactNode;
  itemClassName?: string;
  controlClassName?: string;
  indicatorClassName?: string;
  textClassName?: string;
}

const RadioGroupContext = createContext<RadioGroupContextValue | null>(null);

function useRadioGroup() {
  const context = useContext(RadioGroupContext);
  if (!context) {
    throw new Error('RadioGroupItem must be used within <RadioGroup>.');
  }
  return context;
}

/* -------------------------------------------------------------------------- */
/* Static class maps                                                           */
/* -------------------------------------------------------------------------- */

const durationMs: Record<RadioGroupAnimationDuration, number> = {
  fast: 120,
  normal: 180,
  slow: 260,
};

const rootVariants = cva('relative flex w-full', {
  variants: {
    orientation: {
      vertical: 'flex-col',
      horizontal: 'flex-row',
    },
    gap: {
      none: 'gap-0',
      sm: 'gap-space-4',
      md: 'gap-space-8',
      lg: 'gap-space-12',
      custom: '',
    },
  },
  defaultVariants: { orientation: 'vertical', gap: 'md' },
});

const itemVariants = cva('relative flex w-full overflow-hidden', {
  variants: {
    variant: {
      default: 'border border-transparent bg-transparent',
      card: 'border border-border bg-bg-card',
      outline: 'border border-border bg-transparent',
      ghost: 'border border-transparent bg-transparent',
      button: 'border border-border bg-buttons-secondary',
      custom: '',
    },
    selected: {
      true: '',
      false: '',
    },
    disabled: {
      true: 'opacity-50',
      false: '',
    },
    invalid: {
      true: 'border-semantic-error',
      false: '',
    },
    size: {
      sm: 'gap-space-8 rounded-input px-space-8 py-space-8',
      md: 'gap-space-8 rounded-button px-space-12 py-space-12',
      lg: 'gap-space-12 rounded-large-card px-space-16 py-space-16',
      custom: '',
    },
    radioPosition: {
      'left-center': 'flex-row items-center justify-start',
      'right-center': 'flex-row items-center justify-between',
      'left-top': 'flex-row items-start justify-start',
      'right-top': 'flex-row items-start justify-between',
      'left-bottom': 'flex-row items-end justify-start',
      'right-bottom': 'flex-row items-end justify-between',
    },
  },
  compoundVariants: [
    {
      variant: 'card',
      selected: true,
      className: 'border-border-accent bg-brand-tint-light',
    },
    {
      variant: 'outline',
      selected: true,
      className: 'border-border-accent',
    },
    {
      variant: 'ghost',
      selected: true,
      className: 'bg-bg-chip',
    },
    {
      variant: 'button',
      selected: true,
      className: 'border-brand-accent bg-brand-accent',
    },
  ],
  defaultVariants: {
    variant: 'default',
    selected: false,
    disabled: false,
    invalid: false,
    size: 'md',
    radioPosition: 'left-center',
  },
});

const controlVariants = cva(
  'relative flex items-center justify-center rounded-full border bg-transparent',
  {
    variants: {
      selected: {
        true: 'border-border-accent',
        false: 'border-border-strong',
      },
      disabled: {
        true: 'border-border-strong bg-bg-chip',
        false: '',
      },
      invalid: {
        true: 'border-semantic-error',
        false: '',
      },
      size: {
        sm: 'h-space-16 w-space-16',
        md: 'h-space-24 w-space-24',
        lg: 'h-space-32 w-space-32',
        custom: '',
      },
    },
    defaultVariants: {
      selected: false,
      disabled: false,
      invalid: false,
      size: 'md',
    },
  },
);

const dotClass: Record<RadioGroupSize, string> = {
  sm: 'h-space-4 w-space-4 rounded-full bg-brand-accent',
  md: 'h-space-8 w-space-8 rounded-full bg-brand-accent',
  lg: 'h-space-12 w-space-12 rounded-full bg-brand-accent',
  custom: '',
};

const ringClass: Record<RadioGroupSize, string> = {
  sm: 'h-space-8 w-space-8 rounded-full border border-brand-accent',
  md: 'h-space-12 w-space-12 rounded-full border border-brand-accent',
  lg: 'h-space-16 w-space-16 rounded-full border border-brand-accent',
  custom: '',
};

const checkIconClass: Record<RadioGroupSize, string> = {
  sm: 'h-space-12 w-space-12',
  md: 'h-space-16 w-space-16',
  lg: 'h-space-24 w-space-24',
  custom: '',
};

const contentClass: Record<RadioGroupSize, string> = {
  sm: 'gap-space-4',
  md: 'gap-space-4',
  lg: 'gap-space-8',
  custom: '',
};

const textClass: Record<RadioGroupSize, string> = {
  sm: 'font-helvetica text-mobile-secondary-text leading-[12px]',
  md: 'font-helvetica text-mobile-body-text leading-[14px]',
  lg: 'font-helvetica-bold text-mobile-heading-3 leading-[16px]',
  custom: '',
};

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

function isRtlDirection(dir: RadioGroupDir) {
  return dir === 'rtl' || (dir === 'auto' && I18nManager.isRTL);
}

function resolvePosition(position: RadioGroupRadioPosition, isRtl: boolean) {
  if (!isRtl) return position;
  if (position.startsWith('left-')) {
    return position.replace('left-', 'right-') as RadioGroupRadioPosition;
  }
  return position.replace('right-', 'left-') as RadioGroupRadioPosition;
}

function isControlFirst(position: RadioGroupRadioPosition) {
  return position.startsWith('left-');
}

function isTextLike(node: ReactNode) {
  return typeof node === 'string' || typeof node === 'number';
}

function readableText(node: ReactNode) {
  const nodes = Children.toArray(node);
  if (!nodes.every(isTextLike)) return undefined;
  return nodes.join('');
}

function renderContent(
  children: ReactNode,
  className: string,
  textClassName?: string,
) {
  const nodes = Children.toArray(children);
  if (nodes.length === 0) return null;

  if (nodes.every(isTextLike)) {
    return (
      <Text className={cn(className, textClassName)}>{nodes.join('')}</Text>
    );
  }

  return nodes.map((node, index) => {
    if (!isTextLike(node)) return node;

    const text = String(node);
    if (text.trim().length === 0) return null;

    return (
      <Text key={index} className={cn(className, textClassName)}>
        {text}
      </Text>
    );
  });
}

function hasScale(animation: RadioGroupAnimation) {
  return animation === 'scale' || animation === 'scale-fade';
}

function hasFade(animation: RadioGroupAnimation) {
  return animation === 'fade' || animation === 'scale-fade';
}

/* -------------------------------------------------------------------------- */
/* RadioGroup                                                                  */
/* -------------------------------------------------------------------------- */

export function RadioGroup({
  value,
  defaultValue,
  onValueChange,
  disabled = false,
  readOnly = false,
  required = false,
  invalid = false,
  orientation = 'vertical',
  variant = 'default',
  size = 'md',
  radioPosition = 'left-center',
  indicator = 'dot',
  selectedIcon,
  unselectedIcon,
  itemClassName,
  controlClassName,
  indicatorClassName,
  textClassName,
  className,
  gap = 'md',
  animation = 'scale-fade',
  animationDuration = 'normal',
  dir = 'auto',
  name,
  haptic = true,
  accessibilityLabel,
  accessibilityHint,
  testID,
  children,
}: RadioGroupProps) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const selectedValue = isControlled ? value : internalValue;
  const { selection } = useHaptics();

  const selectValue = useCallback(
    (nextValue: string) => {
      // Re-picking the option that is already selected is not a selection.
      if (disabled || readOnly || nextValue === selectedValue) return false;

      if (haptic) selection();
      if (!isControlled) setInternalValue(nextValue);
      onValueChange?.(nextValue);
      return true;
    },
    [
      disabled,
      haptic,
      isControlled,
      onValueChange,
      readOnly,
      selectedValue,
      selection,
    ],
  );

  const accessibilityValue = [
    selectedValue ? ['selected', selectedValue].join(' ') : undefined,
    required ? 'required' : undefined,
    invalid ? 'invalid' : undefined,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <RadioGroupContext.Provider
      value={{
        selectedValue,
        selectValue,
        disabled,
        readOnly,
        required,
        invalid,
        variant,
        size,
        radioPosition,
        indicator,
        animation,
        durationMs: durationMs[animationDuration],
        isRtl: isRtlDirection(dir),
        selectedIcon,
        unselectedIcon,
        itemClassName,
        controlClassName,
        indicatorClassName,
        textClassName,
      }}
    >
      <View
        accessibilityHint={accessibilityHint}
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="radiogroup"
        accessibilityState={{ disabled }}
        accessibilityValue={{ text: accessibilityValue }}
        className={cn(rootVariants({ orientation, gap }), className)}
        id={name}
        nativeID={name}
        testID={testID}
      >
        {children}
      </View>
    </RadioGroupContext.Provider>
  );
}

/* -------------------------------------------------------------------------- */
/* RadioGroupItem                                                              */
/* -------------------------------------------------------------------------- */

export function RadioGroupItem({
  value,
  children,
  disabled = false,
  radioPosition,
  selectedIcon,
  unselectedIcon,
  className,
  contentClassName,
  controlClassName,
  indicatorClassName,
  textClassName,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: RadioGroupItemProps) {
  const group = useRadioGroup();
  const selected = group.selectedValue === value;
  const itemDisabled = group.disabled || disabled;
  const blocked = itemDisabled || group.readOnly;
  const position = resolvePosition(
    radioPosition ?? group.radioPosition,
    group.isRtl,
  );
  const progress = useSharedValue(selected ? 1 : 0);
  const fadeIndicator = hasFade(group.animation);
  const scaleIndicator = hasScale(group.animation);

  useEffect(() => {
    const next = selected ? 1 : 0;
    progress.value =
      group.animation === 'none'
        ? next
        : withTiming(next, { duration: group.durationMs });
  }, [group.animation, group.durationMs, progress, selected]);

  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: fadeIndicator ? progress.value : selected ? 1 : 0,
    transform: [{ scale: scaleIndicator ? progress.value : 1 }],
  }));

  const handlePress = useCallback(() => {
    if (blocked) return;
    if (group.selectValue(value)) onPress?.();
  }, [blocked, group, onPress, value]);

  const itemTextClass = cn(
    textClass[group.size],
    selected ? 'text-text-primary' : 'text-text-secondary',
    itemDisabled && 'text-text-tertiary',
    group.invalid && 'text-semantic-error',
  );
  const textContent = renderContent(
    children,
    itemTextClass,
    cn(group.textClassName, textClassName),
  );

  const selectedIndicator = selectedIcon ?? group.selectedIcon;
  const unselectedIndicator = unselectedIcon ?? group.unselectedIcon;
  const isCustomControl = group.indicator === 'custom';

  // Default radio: bordered circle + `dot`/`check`/`ring` indicator inside.
  const defaultIndicator = selectedIndicator ?? (
    <>
      {group.indicator === 'check' ? (
        <NativeWindLucideIcon
          className={cn('text-brand-accent', checkIconClass[group.size])}
          icon={Check}
        />
      ) : null}
      {group.indicator === 'dot' ? (
        <View className={dotClass[group.size]} />
      ) : null}
      {group.indicator === 'ring' ? (
        <View className={ringClass[group.size]} />
      ) : null}
    </>
  );

  const control = isCustomControl ? (
    // Fully custom radio — no default circle chrome; caller owns the visual.
    <View
      accessible={false}
      className={cn(
        'relative flex items-center justify-center',
        group.controlClassName,
        controlClassName,
      )}
      pointerEvents="none"
    >
      {!selected && unselectedIndicator ? unselectedIndicator : null}
      <Animated.View
        accessible={false}
        className={cn(
          'absolute flex items-center justify-center',
          group.indicatorClassName,
          indicatorClassName,
        )}
        pointerEvents="none"
        style={indicatorStyle}
      >
        {selectedIndicator}
      </Animated.View>
    </View>
  ) : (
    <View
      accessible={false}
      className={cn(
        controlVariants({
          selected,
          disabled: itemDisabled,
          invalid: group.invalid,
          size: group.size,
        }),
        group.controlClassName,
        controlClassName,
      )}
      pointerEvents="none"
    >
      {!selected && unselectedIndicator ? (
        <View
          accessible={false}
          className="flex items-center justify-center"
          pointerEvents="none"
        >
          {unselectedIndicator}
        </View>
      ) : null}
      <Animated.View
        accessible={false}
        className={cn(
          'absolute flex items-center justify-center',
          group.indicatorClassName,
          indicatorClassName,
        )}
        pointerEvents="none"
        style={indicatorStyle}
      >
        {defaultIndicator}
      </Animated.View>
    </View>
  );

  const content = (
    <View className={cn('flex', contentClass[group.size], contentClassName)}>
      {textContent}
    </View>
  );

  const accessibilityValue = [
    group.required ? 'required' : undefined,
    group.invalid ? 'invalid' : undefined,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel ?? readableText(children)}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled: itemDisabled }}
      accessibilityValue={{ text: accessibilityValue }}
      className={cn(
        itemVariants({
          variant: group.variant,
          selected,
          disabled: itemDisabled,
          invalid: group.invalid,
          size: group.size,
          radioPosition: position,
        }),
        group.itemClassName,
        className,
      )}
      disabled={blocked}
      onPress={handlePress}
      testID={testID}
    >
      {isControlFirst(position) ? control : content}
      {isControlFirst(position) ? content : control}
    </Pressable>
  );
}
