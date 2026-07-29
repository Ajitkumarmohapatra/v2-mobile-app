import { Check } from 'lucide-react-native';
import { memo, useCallback, useMemo, useState, type ReactNode } from 'react';
import { Pressable, Text, View, type PressableProps } from 'react-native';

import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';

import { NativeWindLucideIcon } from '../../nativewind-lucide-icon';
import {
  getNextCheckboxValue,
  getNextSelectedValues,
} from './checkbox-input-utils';

export type CheckboxInputSize = 'sm' | 'md' | 'lg';
export type CheckboxGroupOrientation = 'vertical' | 'horizontal';

export interface CheckboxInputProps extends Omit<
  PressableProps,
  'children' | 'className' | 'disabled' | 'onPress' | 'style'
> {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  showRequiredIndicator?: boolean;
  label?: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  size?: CheckboxInputSize;
  className?: string;
  boxClassName?: string;
  checkIconClassName?: string;
  labelClassName?: string;
  descriptionClassName?: string;
  errorClassName?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

export interface CheckboxOption {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  className?: string;
}

export interface CheckboxGroupProps {
  options: CheckboxOption[];
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  label?: ReactNode;
  helperText?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  showRequiredIndicator?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  size?: CheckboxInputSize;
  orientation?: CheckboxGroupOrientation;
  className?: string;
  optionsClassName?: string;
  itemClassName?: string;
  boxClassName?: string;
  checkIconClassName?: string;
  labelClassName?: string;
  descriptionClassName?: string;
  helperClassName?: string;
  errorClassName?: string;
  accessibilityLabel?: string;
  testID?: string;
}

const sizeClass: Record<
  CheckboxInputSize,
  { box: string; icon: number; rootGap: string }
> = {
  sm: {
    box: 'h-space-16 w-space-16 rounded-[4px]',
    icon: 12,
    rootGap: 'gap-space-8',
  },
  md: {
    box: 'h-space-24 w-space-24 rounded-input',
    icon: 16,
    rootGap: 'gap-space-8',
  },
  lg: {
    box: 'h-space-32 w-space-32 rounded-button',
    icon: 24,
    rootGap: 'gap-space-12',
  },
};

const textClass = {
  label: cn(
    textStyleClassName(mobileTextStyles.secondary),
    'font-helvetica-bold text-text-primary',
  ),
  description: cn(
    textStyleClassName(mobileTextStyles.tertiary),
    'text-text-secondary',
  ),
  helper: cn(
    textStyleClassName(mobileTextStyles.tertiary),
    'text-text-secondary',
  ),
  error: cn(
    textStyleClassName(mobileTextStyles.tertiary),
    'font-helvetica-bold text-semantic-error',
  ),
  required: cn(
    textStyleClassName(mobileTextStyles.tertiary),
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

function CheckboxMark({
  checked,
  disabled,
  invalid,
  size,
  className,
  checkIconClassName,
}: {
  checked: boolean;
  disabled: boolean;
  invalid: boolean;
  size: CheckboxInputSize;
  className?: string;
  checkIconClassName?: string;
}) {
  return (
    <View
      className={cn(
        'items-center justify-center border',
        sizeClass[size].box,
        checked
          ? 'border-brand-accent bg-brand-accent'
          : invalid
            ? 'border-semantic-error bg-semantic-error-bg'
            : 'border-border-input bg-bg-input-field',
        disabled && 'bg-bg-elevated opacity-50',
        className,
      )}
    >
      {checked ? (
        <NativeWindLucideIcon
          className={cn('text-text-on-accent', checkIconClassName)}
          size={sizeClass[size].icon}
          icon={Check}
          strokeWidth={1.8}
        />
      ) : null}
    </View>
  );
}

export function CheckboxInput({
  checked,
  defaultChecked = false,
  onCheckedChange,
  disabled = false,
  readOnly = false,
  required = false,
  showRequiredIndicator = true,
  label,
  description,
  error,
  size = 'md',
  className,
  boxClassName,
  checkIconClassName,
  labelClassName,
  descriptionClassName,
  errorClassName,
  accessibilityLabel,
  accessibilityHint,
  testID,
  ...pressableProps
}: CheckboxInputProps) {
  const isControlled = checked !== undefined;
  const [internalChecked, setInternalChecked] = useState(defaultChecked);
  const isChecked = isControlled ? checked : internalChecked;
  const isBlocked = disabled || readOnly;
  const isInvalid = hasContent(error);
  const readableLabel = isTextLike(label) ? String(label) : undefined;

  const commit = useCallback(() => {
    if (isBlocked) return;
    const nextChecked = getNextCheckboxValue(isChecked);
    if (!isControlled) setInternalChecked(nextChecked);
    onCheckedChange?.(nextChecked);
  }, [isBlocked, isChecked, isControlled, onCheckedChange]);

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

  return (
    <Pressable
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel ?? readableLabel}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: isChecked, disabled }}
      className={cn(
        'w-full flex-row items-start',
        sizeClass[size].rootGap,
        disabled && 'opacity-60',
        className,
      )}
      disabled={isBlocked}
      hitSlop={8}
      onPress={commit}
      testID={testID}
      {...pressableProps}
    >
      <CheckboxMark
        checked={isChecked}
        checkIconClassName={checkIconClassName}
        className={boxClassName}
        disabled={disabled}
        invalid={isInvalid}
        size={size}
      />

      {labelText || descriptionText || errorText ? (
        <View className="min-w-0 flex-1 gap-space-4">
          {labelText || (required && showRequiredIndicator) ? (
            <View className="flex-row items-center gap-space-4">
              {labelText}
              {required && showRequiredIndicator ? (
                <Text className={textClass.required}>*</Text>
              ) : null}
            </View>
          ) : null}
          {descriptionText}
          {errorText}
        </View>
      ) : null}
    </Pressable>
  );
}

interface CheckboxGroupItemProps {
  option: CheckboxOption;
  checked: boolean;
  disabled: boolean;
  invalid: boolean;
  size: CheckboxInputSize;
  onToggle: (value: string) => void;
  itemClassName?: string;
  boxClassName?: string;
  checkIconClassName?: string;
  labelClassName?: string;
  descriptionClassName?: string;
}

const CheckboxGroupItem = memo(function CheckboxGroupItem({
  option,
  checked,
  disabled,
  invalid,
  size,
  onToggle,
  itemClassName,
  boxClassName,
  checkIconClassName,
  labelClassName,
  descriptionClassName,
}: CheckboxGroupItemProps) {
  const readableLabel = isTextLike(option.label)
    ? String(option.label)
    : undefined;

  return (
    <Pressable
      accessibilityLabel={readableLabel}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      className={cn(
        'w-full flex-row items-start',
        sizeClass[size].rootGap,
        disabled && 'opacity-60',
        itemClassName,
        option.className,
      )}
      disabled={disabled}
      hitSlop={8}
      onPress={() => onToggle(option.value)}
    >
      <CheckboxMark
        checked={checked}
        checkIconClassName={checkIconClassName}
        className={boxClassName}
        disabled={disabled}
        invalid={invalid}
        size={size}
      />
      <View className="min-w-0 flex-1 gap-space-4">
        {renderText(option.label, textClass.label, labelClassName)}
        {renderText(
          option.description,
          textClass.description,
          descriptionClassName,
        )}
      </View>
    </Pressable>
  );
});

export function CheckboxGroup({
  options,
  value,
  defaultValue = [],
  onValueChange,
  label,
  helperText,
  error,
  required = false,
  showRequiredIndicator = true,
  disabled = false,
  readOnly = false,
  size = 'md',
  orientation = 'vertical',
  className,
  optionsClassName,
  itemClassName,
  boxClassName,
  checkIconClassName,
  labelClassName,
  descriptionClassName,
  helperClassName,
  errorClassName,
  accessibilityLabel,
  testID,
}: CheckboxGroupProps) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const activeValue = isControlled ? value : internalValue;
  const selectedSet = useMemo(() => new Set(activeValue), [activeValue]);
  const isBlocked = disabled || readOnly;
  const isInvalid = hasContent(error);

  const toggle = useCallback(
    (nextValue: string) => {
      if (isBlocked) return;
      const nextSelected = getNextSelectedValues(activeValue, nextValue);
      if (!isControlled) setInternalValue(nextSelected);
      onValueChange?.(nextSelected);
    },
    [activeValue, isBlocked, isControlled, onValueChange],
  );

  const groupLabel = renderText(label, textClass.label, labelClassName);
  const helper = isInvalid
    ? renderText(error, textClass.error, errorClassName)
    : renderText(helperText, textClass.helper, helperClassName);

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      className={cn('w-full gap-space-8', disabled && 'opacity-60', className)}
      testID={testID}
    >
      {groupLabel || (required && showRequiredIndicator) ? (
        <View className="flex-row items-center gap-space-4">
          {groupLabel}
          {required && showRequiredIndicator ? (
            <Text className={textClass.required}>*</Text>
          ) : null}
        </View>
      ) : null}

      <View
        className={cn(
          orientation === 'horizontal'
            ? 'flex-row flex-wrap gap-space-12'
            : 'flex-col gap-space-12',
          optionsClassName,
        )}
      >
        {options.map((option) => (
          <CheckboxGroupItem
            key={option.value}
            boxClassName={boxClassName}
            checkIconClassName={checkIconClassName}
            checked={selectedSet.has(option.value)}
            descriptionClassName={descriptionClassName}
            disabled={isBlocked || Boolean(option.disabled)}
            invalid={isInvalid}
            itemClassName={itemClassName}
            labelClassName={labelClassName}
            option={option}
            size={size}
            onToggle={toggle}
          />
        ))}
      </View>

      {helper ? (
        <View
          accessibilityLiveRegion={isInvalid ? 'polite' : undefined}
          accessibilityRole={isInvalid ? 'alert' : undefined}
        >
          {helper}
        </View>
      ) : null}
    </View>
  );
}
