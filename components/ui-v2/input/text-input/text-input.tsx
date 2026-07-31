import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  TextInput as RNTextInput,
  Text,
  View,
  type TextInputProps as RNTextInputProps,
} from 'react-native';
import Animated from 'react-native-reanimated';

import { useErrorShake } from '@/lib/haptics';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';

import {
  getTextInputAutoCapitalize,
  getTextInputAutoComplete,
  getTextInputKeyboardType,
  getTextInputTextContentType,
  sanitizeTextInputValue,
  type TextInputVariant,
} from './text-input-utils';

export type TextInputAddonPosition = 'inside' | 'outside';

export interface TextInputProps extends Omit<
  RNTextInputProps,
  | 'autoCapitalize'
  | 'autoComplete'
  | 'children'
  | 'defaultValue'
  | 'editable'
  | 'keyboardType'
  | 'onChangeText'
  | 'readOnly'
  | 'style'
  | 'textContentType'
  | 'value'
> {
  value?: string;
  defaultValue?: string;
  onChangeText?: (value: string) => void;
  variant?: TextInputVariant;
  label?: ReactNode;
  helperText?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  showRequiredIndicator?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  prefix?: ReactNode;
  suffix?: ReactNode;
  prefixPosition?: TextInputAddonPosition;
  suffixPosition?: TextInputAddonPosition;
  autoCapitalize?: RNTextInputProps['autoCapitalize'];
  autoComplete?: RNTextInputProps['autoComplete'];
  keyboardType?: RNTextInputProps['keyboardType'];
  textContentType?: RNTextInputProps['textContentType'];
  className?: string;
  labelClassName?: string;
  inputClassName?: string;
  fieldClassName?: string;
  helperClassName?: string;
  errorClassName?: string;
  addonClassName?: string;
  /**
   * Shake the field and fire the Error haptic when `error` appears. Default
   * `true`. Turn off where the screen drives the feedback itself, or where an
   * error is shown as standing state rather than as the result of an action.
   */
  haptic?: boolean;
}

type FocusEvent = Parameters<NonNullable<RNTextInputProps['onFocus']>>[0];
type BlurEvent = Parameters<NonNullable<RNTextInputProps['onBlur']>>[0];

/**
 * The field's own type scale. Sizes match the design tokens; no entry sets a
 * line height. The editable line and its addons keep the font's natural leading
 * so ascenders are never clipped, and the field's height comes from the box
 * below rather than from a pinned line box.
 */
const textClass = {
  label: 'font-helvetica-bold text-[12px] text-text-primary',
  input: 'font-mono text-[14px] text-text-primary',
  /** Prefix / suffix adornments read as part of the value, so they match it. */
  addon: 'font-mono text-[14px] text-text-secondary',
  helper: 'font-helvetica text-[10px] text-text-secondary',
  error: 'font-helvetica-bold text-[10px] text-semantic-error',
  required: 'font-helvetica-bold text-[10px] text-semantic-error',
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
  return (
    <Text className={cn(className, 'leading-[100%]', overrideClassName)}>
      {node}
    </Text>
  );
}

function InputAddon({
  children,
  className,
  position,
}: {
  children: ReactNode;
  className?: string;
  position: TextInputAddonPosition;
}) {
  if (!hasContent(children)) return null;

  return (
    <View
      className={cn(
        'items-center justify-center',
        position === 'outside' &&
          'h-space-48 rounded-input border border-border-input bg-bg-input-field px-space-12 leading-[100%]',
        className,
      )}
      pointerEvents="box-none"
    >
      {renderText(children, textClass.addon)}
    </View>
  );
}

export const TextInput = forwardRef<RNTextInput, TextInputProps>(
  (
    {
      value,
      defaultValue = '',
      onChangeText,
      variant = 'text',
      label,
      helperText,
      error,
      required = false,
      showRequiredIndicator = true,
      disabled = false,
      readOnly = false,
      prefix,
      suffix,
      prefixPosition = 'outside',
      suffixPosition = 'inside',
      autoCapitalize,
      autoComplete,
      keyboardType,
      textContentType,
      className,
      labelClassName,
      inputClassName,
      fieldClassName,
      helperClassName,
      errorClassName,
      addonClassName,
      haptic = true,
      accessibilityLabel,
      placeholder,
      onBlur,
      onFocus,
      ...inputProps
    },
    forwardedRef,
  ) => {
    const inputRef = useRef<RNTextInput>(null);
    const themeColors = useThemeColors();
    const isControlled = value !== undefined;
    const [internalValue, setInternalValue] = useState(
      sanitizeTextInputValue(variant, value ?? defaultValue),
    );
    const [isFocused, setIsFocused] = useState(false);
    const isBlocked = disabled || readOnly;
    const isInvalid = hasContent(error);
    const activeValue = isControlled ? value : internalValue;
    // Wobbles the box and its addons, not the label or the message below it.
    // Edge-triggered, so a field that validates as the user types shakes once
    // when the value turns invalid rather than on every keystroke after it.
    const { shakeStyle } = useErrorShake(isInvalid, haptic);

    useImperativeHandle(forwardedRef, () => inputRef.current as RNTextInput);

    useEffect(() => {
      if (isControlled) {
        setInternalValue(sanitizeTextInputValue(variant, value ?? ''));
      }
    }, [isControlled, value, variant]);

    const commitText = (nextText: string) => {
      const sanitized = sanitizeTextInputValue(variant, nextText);
      if (!isControlled) setInternalValue(sanitized);
      onChangeText?.(sanitized);
    };

    const handleFocus = (event: FocusEvent) => {
      setIsFocused(true);
      onFocus?.(event);
    };

    const handleBlur = (event: BlurEvent) => {
      setIsFocused(false);
      onBlur?.(event);
    };

    const labelText = renderText(label, textClass.label, labelClassName);
    const helper = isInvalid
      ? renderText(error, textClass.error, errorClassName)
      : renderText(helperText, textClass.helper, helperClassName);
    const readableLabel = isTextLike(label) ? String(label) : undefined;
    const resolvedKeyboardType =
      keyboardType ?? getTextInputKeyboardType(variant);
    const resolvedAutoCapitalize =
      autoCapitalize ?? getTextInputAutoCapitalize(variant, undefined);
    const resolvedTextContentType =
      textContentType ?? getTextInputTextContentType(variant);
    const resolvedAutoComplete =
      autoComplete ?? getTextInputAutoComplete(variant);

    return (
      <View className={cn('w-full gap-2', className)}>
        {labelText || (required && showRequiredIndicator) ? (
          <View className="flex-row items-center gap-1">
            {labelText}
            {required && showRequiredIndicator ? (
              <Text className={cn('leading-[100%]', textClass.required)}>
                *
              </Text>
            ) : null}
          </View>
        ) : null}

        <Animated.View
          className="flex-row items-center gap-2"
          style={shakeStyle}
        >
          {prefix && prefixPosition === 'outside' ? (
            <InputAddon
              className={cn('leading-[100%]', addonClassName)}
              position="outside"
            >
              {prefix}
            </InputAddon>
          ) : null}

          <View
            className={cn(
              'min-h-space-48 min-w-0 flex-1 flex-row items-center gap-2 rounded-input border bg-bg-input-field px-3 py-4',
              isFocused ? 'border-border-focus' : 'border-border-input',
              isInvalid && 'border-semantic-error bg-semantic-error-bg',
              disabled && 'opacity-50',
              fieldClassName,
            )}
          >
            {prefix && prefixPosition === 'inside' ? (
              <InputAddon
                className={cn('leading-[100%]', addonClassName)}
                position="inside"
              >
                {prefix}
              </InputAddon>
            ) : null}

            <RNTextInput
              ref={inputRef}
              accessibilityLabel={accessibilityLabel ?? readableLabel}
              autoCapitalize={resolvedAutoCapitalize}
              autoComplete={resolvedAutoComplete}
              className={cn(
                'min-w-0 flex-1 p-0 leading-[100%] outline-none',
                textClass.input,
                inputClassName,
              )}
              editable={!isBlocked}
              keyboardType={resolvedKeyboardType}
              onBlur={handleBlur}
              onChangeText={commitText}
              onFocus={handleFocus}
              placeholder={placeholder}
              placeholderTextColor={themeColors.text.placeholder}
              readOnly={readOnly}
              textContentType={resolvedTextContentType}
              value={activeValue}
              {...inputProps}
            />

            {suffix && suffixPosition === 'inside' ? (
              <InputAddon
                className={cn('leading-[100%]', addonClassName)}
                position="inside"
              >
                {suffix}
              </InputAddon>
            ) : null}
          </View>

          {suffix && suffixPosition === 'outside' ? (
            <InputAddon
              className={cn('leading-[100%]', addonClassName)}
              position="outside"
            >
              {suffix}
            </InputAddon>
          ) : null}
        </Animated.View>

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
  },
);

TextInput.displayName = 'TextInput';
