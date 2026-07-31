import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Pressable, Text, View, type PressableProps } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useHaptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';

const TRACK_WIDTH = 60;
const TRACK_PADDING = 4;
const THUMB_SIZE = 24;
const THUMB_TRAVEL = TRACK_WIDTH - TRACK_PADDING * 2 - THUMB_SIZE;

export type SwitchInputLabelPosition = 'left' | 'right' | 'top' | 'bottom';

export interface SwitchInputProps extends Omit<
  PressableProps,
  'children' | 'className' | 'disabled' | 'onPress' | 'style'
> {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  onValueChange?: (checked: boolean) => void;
  onPress?: (checked: boolean) => void;
  disabled?: boolean;
  loading?: boolean;
  readOnly?: boolean;
  required?: boolean;
  showRequiredIndicator?: boolean;
  name?: string;
  label?: ReactNode;
  labelPosition?: SwitchInputLabelPosition;
  description?: ReactNode;
  error?: ReactNode;
  className?: string;
  trackClassName?: string;
  thumbClassName?: string;
  labelClassName?: string;
  descriptionClassName?: string;
  errorClassName?: string;
  /** Selection haptic when the switch is flipped. Default `true`. */
  haptic?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

const rootClass: Record<SwitchInputLabelPosition, string> = {
  left: 'flex-row items-center gap-space-8',
  right: 'flex-row items-center gap-space-8',
  top: 'flex-col items-start gap-space-8',
  bottom: 'flex-col items-start gap-space-8',
};

const labelStackClass: Record<SwitchInputLabelPosition, string> = {
  left: 'items-end',
  right: 'items-start',
  top: 'items-start',
  bottom: 'items-start',
};

const textClass = {
  label: cn(
    'font-helvetica text-mobile-secondary-text leading-[12px]',
    'font-helvetica-bold text-text-primary',
  ),
  description: cn(
    'font-helvetica text-mobile-tertiary-text leading-[10px]',
    'text-text-secondary',
  ),
  error: cn(
    'font-helvetica text-mobile-tertiary-text leading-[10px]',
    'text-semantic-error',
  ),
  required: cn(
    'font-helvetica text-mobile-tertiary-text leading-[10px]',
    'font-helvetica-bold text-semantic-error',
  ),
  disabled: 'text-text-tertiary',
};

function isTextLike(node: ReactNode) {
  return typeof node === 'string' || typeof node === 'number';
}

function hasContent(node: ReactNode) {
  if (node == null || typeof node === 'boolean') return false;
  if (typeof node === 'string') return node.length > 0;
  return true;
}

function renderText(
  node: ReactNode,
  className: string,
  overrideClassName?: string,
) {
  if (!hasContent(node)) return null;
  if (!isTextLike(node)) return node;
  return <Text className={cn(className, overrideClassName)}>{node}</Text>;
}

export function SwitchInput({
  checked,
  defaultChecked = false,
  onCheckedChange,
  onValueChange,
  onPress,
  disabled = false,
  loading = false,
  readOnly = false,
  required = false,
  showRequiredIndicator = false,
  name,
  label,
  labelPosition = 'right',
  description,
  error,
  className,
  trackClassName,
  thumbClassName,
  labelClassName,
  descriptionClassName,
  errorClassName,
  haptic = true,
  accessibilityLabel,
  accessibilityHint,
  testID,
  nativeID,
  id,
  ...pressableProps
}: SwitchInputProps) {
  const isControlled = checked !== undefined;
  const [internalChecked, setInternalChecked] = useState(defaultChecked);
  const isChecked = isControlled ? checked : internalChecked;
  const isBlocked = disabled || loading || readOnly;
  const isInvalid = hasContent(error);
  const { selection } = useHaptics();

  const thumbProgress = useSharedValue(isChecked ? 1 : 0);
  useEffect(() => {
    thumbProgress.value = withTiming(isChecked ? 1 : 0, { duration: 180 });
  }, [isChecked, thumbProgress]);

  const commit = useCallback(() => {
    if (isBlocked) return;

    if (haptic) selection();
    const next = !isChecked;
    if (!isControlled) setInternalChecked(next);
    onCheckedChange?.(next);
    onValueChange?.(next);
    onPress?.(next);
  }, [
    haptic,
    isBlocked,
    isChecked,
    isControlled,
    onCheckedChange,
    onPress,
    onValueChange,
    selection,
  ]);

  const labelText = renderText(
    label,
    cn(
      textClass.label,
      disabled && textClass.disabled,
      isInvalid && textClass.error,
    ),
    labelClassName,
  );
  const descriptionText = renderText(
    description,
    cn(textClass.description, disabled && textClass.disabled),
    descriptionClassName,
  );
  const errorText = renderText(error, textClass.error, errorClassName);
  const readableLabel = isTextLike(label) ? String(label) : undefined;

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: thumbProgress.value * THUMB_TRAVEL }],
  }));

  const track = (
    <View
      className={cn(
        'flex h-space-32 w-space-64 flex-row items-center justify-start overflow-hidden rounded-full p-space-4',
        isChecked ? 'bg-brand-accent' : 'bg-bg-chip',
        isInvalid && 'bg-semantic-error-bg',
        trackClassName,
        'border-0',
      )}
      pointerEvents="none"
    >
      <Animated.View
        className={cn(
          'h-space-24 w-space-24 rounded-full bg-bg-input-field shadow-card',
          disabled && 'bg-bg-elevated',
          thumbClassName,
        )}
        style={thumbStyle}
      />
    </View>
  );

  const labelContent =
    labelText || descriptionText || errorText ? (
      <View
        className={cn('flex gap-space-4', labelStackClass[labelPosition])}
        pointerEvents="none"
      >
        {labelText || (required && showRequiredIndicator) ? (
          <View className="flex flex-row items-center gap-space-4">
            {labelText}
            {required && showRequiredIndicator ? (
              <Text className={textClass.required}>*</Text>
            ) : null}
          </View>
        ) : null}
        {descriptionText}
        {errorText}
      </View>
    ) : null;

  const controlFirst = labelPosition === 'right' || labelPosition === 'bottom';
  const accessibilityValue = [
    String(isChecked),
    required ? 'required' : undefined,
    isInvalid ? 'invalid' : undefined,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel ?? readableLabel}
      accessibilityRole="switch"
      accessibilityState={{ checked: isChecked, disabled, busy: loading }}
      accessibilityValue={{ text: accessibilityValue }}
      className={cn(
        'relative flex w-fit',
        rootClass[labelPosition],
        disabled && 'opacity-50',
        loading && 'opacity-70',
        className,
      )}
      disabled={isBlocked}
      id={id ?? name}
      nativeID={nativeID ?? name}
      onPress={commit}
      testID={testID}
      {...pressableProps}
    >
      {controlFirst ? track : labelContent}
      {controlFirst ? labelContent : track}
    </Pressable>
  );
}

export const Switch = SwitchInput;
