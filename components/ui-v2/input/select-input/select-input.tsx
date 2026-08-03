import { Check, ChevronDown } from 'lucide-react-native';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useErrorShake, useHaptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';

import { NativeWindLucideIcon } from '../../nativewind-lucide-icon';

export interface SelectInputOption {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  className?: string;
}

export interface SelectInputProps {
  options: SelectInputOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  label?: ReactNode;
  placeholder?: ReactNode;
  helperText?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  showRequiredIndicator?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
  triggerClassName?: string;
  dropdownClassName?: string;
  optionClassName?: string;
  labelClassName?: string;
  selectedLabelClassName?: string;
  descriptionClassName?: string;
  helperClassName?: string;
  errorClassName?: string;
  iconClassName?: string;
  /**
   * Selection haptic on pick, plus shake and Error haptic when `error` appears.
   * Default `true`.
   */
  haptic?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

const textClass = {
  label: cn(
    'font-helvetica text-mobile-secondary-text leading-[12px]',
    'font-helvetica-bold text-text-primary',
  ),
  value: cn(
    'font-helvetica text-mobile-body-text leading-[125%]',
    'font-helvetica text-text-primary',
  ),
  placeholder: cn(
    'font-helvetica text-mobile-body-text leading-[125%]',
    'text-text-placeholder',
  ),
  description: cn(
    'font-helvetica text-mobile-tertiary-text leading-[10px]',
    'text-text-secondary',
  ),
  helper: cn(
    'font-helvetica text-mobile-tertiary-text leading-[10px]',
    'text-text-secondary',
  ),
  error: cn(
    'font-helvetica text-mobile-tertiary-text leading-[10px]',
    'font-helvetica-bold text-semantic-error',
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

export function SelectInput({
  options,
  value,
  defaultValue = '',
  onValueChange,
  label,
  placeholder = 'Select option',
  helperText,
  error,
  required = false,
  showRequiredIndicator = true,
  disabled = false,
  readOnly = false,
  className,
  triggerClassName,
  dropdownClassName,
  optionClassName,
  labelClassName,
  selectedLabelClassName,
  descriptionClassName,
  helperClassName,
  errorClassName,
  iconClassName,
  haptic = true,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: SelectInputProps) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const selectedValue = isControlled ? value : internalValue;
  const selectedOption = useMemo(
    () => options.find((option) => option.value === selectedValue),
    [options, selectedValue],
  );
  const isBlocked = disabled || readOnly;
  const isInvalid = hasContent(error);
  const readableLabel = isTextLike(label) ? String(label) : undefined;
  const { selection } = useHaptics();
  const { shakeStyle } = useErrorShake(isInvalid, haptic);

  const toggleOpen = useCallback(() => {
    if (isBlocked) return;
    setOpen((current) => !current);
  }, [isBlocked]);

  const selectOption = useCallback(
    (option: SelectInputOption) => {
      if (isBlocked || option.disabled) return;
      if (haptic) selection();
      if (!isControlled) setInternalValue(option.value);
      onValueChange?.(option.value);
      setOpen(false);
    },
    [haptic, isBlocked, isControlled, onValueChange, selection],
  );

  const labelText = renderText(label, textClass.label, labelClassName);
  const helper = isInvalid
    ? renderText(error, textClass.error, errorClassName)
    : renderText(helperText, textClass.helper, helperClassName);
  const valueText = selectedOption
    ? renderText(selectedOption.label, textClass.value, selectedLabelClassName)
    : renderText(placeholder, textClass.placeholder);

  return (
    <View
      className={cn('relative w-full gap-space-8', className)}
      testID={testID}
    >
      {labelText || (required && showRequiredIndicator) ? (
        <View className="flex-row items-center gap-space-4">
          {labelText}
          {required && showRequiredIndicator ? (
            <Text className={textClass.required}>*</Text>
          ) : null}
        </View>
      ) : null}

      <Animated.View className="w-full" style={shakeStyle}>
        <Pressable
          accessibilityHint={accessibilityHint}
          accessibilityLabel={accessibilityLabel ?? readableLabel}
          accessibilityRole="button"
          accessibilityState={{ disabled, expanded: open }}
          className={cn(
            'h-space-48 w-full flex-row items-center justify-between rounded-input border bg-bg-input-field px-space-12',
            open ? 'border-border-focus' : 'border-border-input',
            isInvalid && 'border-semantic-error bg-semantic-error-bg',
            disabled && 'opacity-50',
            triggerClassName,
          )}
          disabled={isBlocked}
          onPress={toggleOpen}
        >
          <View className="min-w-0 flex-1">{valueText}</View>
          <NativeWindLucideIcon
            className={cn(
              'h-space-16 w-space-16 text-text-secondary',
              open && 'rotate-180 text-text-primary',
              iconClassName,
            )}
            icon={ChevronDown}
          />
        </Pressable>
      </Animated.View>

      {open ? (
        <View
          className={cn(
            'max-h-[220px] w-full overflow-hidden rounded-large-card border border-border-subtle bg-bg-input-field shadow-card',
            dropdownClassName,
          )}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            showsVerticalScrollIndicator={options.length > 5}
          >
            {options.map((option) => {
              const selected = option.value === selectedValue;
              const optionDisabled = disabled || option.disabled;
              return (
                <Pressable
                  key={option.value}
                  accessibilityLabel={
                    isTextLike(option.label) ? String(option.label) : undefined
                  }
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: optionDisabled }}
                  className={cn(
                    'min-h-space-48 w-full flex-row items-center justify-between gap-space-12 border-b border-border-subtle px-space-12 py-space-12',
                    selected && 'bg-brand-tint-light',
                    optionDisabled && 'opacity-50',
                    optionClassName,
                    option.className,
                  )}
                  disabled={optionDisabled}
                  onPress={() => selectOption(option)}
                >
                  <View className="min-w-0 flex-1 gap-space-4">
                    {renderText(
                      option.label,
                      cn(textClass.value, optionDisabled && textClass.disabled),
                      selected ? selectedLabelClassName : undefined,
                    )}
                    {renderText(
                      option.description,
                      cn(
                        textClass.description,
                        optionDisabled && textClass.disabled,
                      ),
                      descriptionClassName,
                    )}
                  </View>
                  {selected ? (
                    <NativeWindLucideIcon
                      className="h-space-16 w-space-16 text-brand-secondary"
                      icon={Check}
                      strokeWidth={3}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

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
