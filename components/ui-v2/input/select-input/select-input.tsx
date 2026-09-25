import { useShakeOnSignal } from '@/lib/feedback';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Check, ChevronDown } from 'lucide-react-native';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import {
  Pressable,
  TextInput as RNTextInput,
  ScrollView,
  Text,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { Drawer } from '../../drawer';
import { NativeWindLucideIcon } from '../../nativewind-lucide-icon';
import { InputErrorMessage } from '../input-error-message';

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

  presentation?: 'inline' | 'sheet';
  searchable?: boolean;
  /** Increment to replay the visual validation cue for this control. */
  shakeSignal?: number;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

const textClass = {
  label:
    'font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary',
  value: 'font-mulish text-mobile-heading-3 leading-[150%] text-text-primary',
  placeholder:
    'font-mulish text-mobile-heading-3 leading-[150%] text-text-placeholder',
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
  presentation = 'inline',
  searchable = false,
  shakeSignal,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: SelectInputProps) {
  const isControlled = value !== undefined;
  const colors = useThemeColors();
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const selectedValue = isControlled ? value : internalValue;
  const selectedOption = useMemo(
    () => options.find((option) => option.value === selectedValue),
    [options, selectedValue],
  );
  const isBlocked = disabled || readOnly;
  const isInvalid = hasContent(error);
  const readableLabel = isTextLike(label) ? String(label) : undefined;
  const shakeStyle = useShakeOnSignal(shakeSignal);
  const placeholderColor = colors.text.placeholder;

  const normalizedSearchText = searchText.trim().toLowerCase();
  const visibleOptions = options.filter((option) => {
    if (!normalizedSearchText || !isTextLike(option.label)) return true;
    return String(option.label).toLowerCase().includes(normalizedSearchText);
  });

  const toggleOpen = useCallback(() => {
    if (isBlocked) return;
    setSearchText('');
    setOpen((current) => !current);
  }, [isBlocked]);

  function closeList() {
    setSearchText('');
    setOpen(false);
  }

  const selectOption = useCallback(
    (option: SelectInputOption) => {
      if (isBlocked || option.disabled) return;
      if (option.value === selectedValue) {
        setOpen(false);
        return;
      }
      if (!isControlled) setInternalValue(option.value);
      onValueChange?.(option.value);
      setOpen(false);
    },
    [isBlocked, isControlled, onValueChange, selectedValue],
  );

  function renderOption(option: SelectInputOption) {
    const isSelected = option.value === selectedValue;
    const isOptionDisabled = disabled || option.disabled;
    return (
      <Pressable
        key={option.value}
        accessibilityLabel={
          isTextLike(option.label) ? String(option.label) : undefined
        }
        accessibilityRole="button"
        accessibilityState={{
          selected: isSelected,
          disabled: isOptionDisabled,
        }}
        className={cn(
          'min-h-control w-full flex-row items-center justify-between gap-3 border-b border-border-subtle px-3 py-3',
          isSelected && 'bg-brand-tint-light',
          isOptionDisabled && 'opacity-50',
          optionClassName,
          option.className,
        )}
        disabled={isOptionDisabled}
        onPress={() => selectOption(option)}
      >
        <View className="min-w-0 flex-1 gap-1">
          {renderText(
            option.label,
            cn(textClass.value, isOptionDisabled && textClass.disabled),
            isSelected ? selectedLabelClassName : undefined,
          )}
          {renderText(
            option.description,
            cn(textClass.description, isOptionDisabled && textClass.disabled),
            descriptionClassName,
          )}
        </View>
        {isSelected ? (
          <NativeWindLucideIcon
            className="h-4 w-4 shrink-0 text-brand-secondary"
            icon={Check}
            strokeWidth={3}
          />
        ) : null}
      </Pressable>
    );
  }

  const labelText = renderText(label, textClass.label, labelClassName);
  const helper = isInvalid ? (
    <InputErrorMessage className={errorClassName}>{error}</InputErrorMessage>
  ) : (
    renderText(helperText, textClass.helper, helperClassName)
  );
  const valueText = selectedOption
    ? renderText(selectedOption.label, textClass.value, selectedLabelClassName)
    : renderText(placeholder, textClass.placeholder);

  return (
    <View className={cn('relative w-full gap-1', className)} testID={testID}>
      {labelText || (required && showRequiredIndicator) ? (
        <View className="flex-row items-center gap-1">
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
            'min-h-control w-full flex-row items-center justify-between rounded-input border bg-bg-input-field px-3 py-3',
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
              'h-4 w-4 shrink-0 text-text-secondary',
              open && 'rotate-180 text-text-primary',
              iconClassName,
            )}
            icon={ChevronDown}
          />
        </Pressable>
      </Animated.View>

      {presentation === 'sheet' ? (
        <Drawer
          bottomClearance={24}
          contentClassName="gap-3"
          open={open}
          scrollable={false}
          onClose={closeList}
        >
          {readableLabel ? (
            <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
              {readableLabel}
            </Text>
          ) : null}
          {searchable ? (
            <RNTextInput
              accessibilityLabel="Search options"
              autoCorrect={false}
              className="min-h-control w-full rounded-input border border-border-input bg-bg-input-field px-3 font-mulish text-mobile-heading-3 leading-[150%] text-text-primary"
              placeholder="Search"
              placeholderTextColor={placeholderColor}
              value={searchText}
              onChangeText={setSearchText}
            />
          ) : null}
          <ScrollView
            className="max-h-[22rem] w-full overflow-hidden rounded-large-card border border-border-subtle"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
          >
            {visibleOptions.map(renderOption)}
          </ScrollView>
          {visibleOptions.length === 0 ? (
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              No matches for “{searchText.trim()}”.
            </Text>
          ) : null}
        </Drawer>
      ) : null}
      {presentation === 'inline' && open ? (
        <View
          className={cn(
            'max-h-[14rem] w-full overflow-hidden rounded-large-card border border-border-subtle bg-bg-input-field shadow-card',
            dropdownClassName,
          )}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            showsVerticalScrollIndicator={options.length > 5}
          >
            {options.map(renderOption)}
          </ScrollView>
        </View>
      ) : null}

      {helper}
    </View>
  );
}
