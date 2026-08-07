import { cn } from '@/lib/utils';
import { Check } from 'lucide-react-native';
import { memo, useCallback, useMemo, useState, type ReactNode } from 'react';
import { Pressable, Text, View, type PressableProps } from 'react-native';
import { NativeWindLucideIcon } from '../../nativewind-lucide-icon';
import { InputErrorMessage } from '../input-error-message';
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
    box: 'h-4 w-4 rounded-[4px]',
    icon: 12,
    rootGap: 'gap-1',
  },
  md: {
    box: 'h-6 w-6 rounded-input',
    icon: 16,
    rootGap: 'gap-1',
  },
  lg: {
    box: 'h-8 w-8 rounded-button',
    icon: 24,
    rootGap: 'gap-1',
  },
};

const textClass = {
  label:
    'font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary',
  description: cn(
    'font-mulish text-mobile-tertiary-text leading-[150%]',
    'text-text-secondary',
  ),
  helper: cn(
    'font-mulish text-mobile-tertiary-text leading-[150%]',
    'text-text-secondary',
  ),
  required: cn(
    'font-mulish text-mobile-tertiary-text leading-[150%]',
    'font-mulish-bold text-semantic-error',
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
        'items-center justify-center',
        sizeClass[size].box,
        checked
          ? 'border border-brand-accent bg-brand-accent'
          : invalid
            ? 'border border-semantic-error bg-semantic-error-bg'
            : 'border-[0.5px] border-text-highlighted-text bg-bg-input-field',
        disabled &&
          'border-[0.5px] border-text-highlighted-text bg-bg-elevated opacity-50',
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
      isInvalid && 'text-semantic-error',
    ),
    labelClassName,
  );
  const descriptionText = renderText(
    description,
    cn(textClass.description, disabled && textClass.disabled),
    descriptionClassName,
  );
  const errorText = isInvalid ? (
    <InputErrorMessage className={errorClassName}>{error}</InputErrorMessage>
  ) : null;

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
        <View className="min-w-0 flex-1 gap-1">
          {labelText || (required && showRequiredIndicator) ? (
            <View className="flex-row items-center gap-1">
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
      <View className="min-w-0 flex-1 gap-1">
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
  const helper = isInvalid ? (
    <InputErrorMessage className={errorClassName}>{error}</InputErrorMessage>
  ) : (
    renderText(helperText, textClass.helper, helperClassName)
  );

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      className={cn('w-full gap-1', disabled && 'opacity-60', className)}
      testID={testID}
    >
      {groupLabel || (required && showRequiredIndicator) ? (
        <View className="flex-row items-center gap-1">
          {groupLabel}
          {required && showRequiredIndicator ? (
            <Text className={textClass.required}>*</Text>
          ) : null}
        </View>
      ) : null}

      <View
        className={cn(
          orientation === 'horizontal'
            ? 'flex-row flex-wrap gap-3'
            : 'flex-col gap-3',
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

      {helper}
    </View>
  );
}
