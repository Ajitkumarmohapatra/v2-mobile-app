import { LoadingSpinner } from '@/components/ui-v2/loading-spinner';
import { useShakeOnSignal } from '@/lib/feedback';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import {
  forwardRef,
  memo,
  useImperativeHandle,
  useRef,
  type ReactNode,
} from 'react';
import {
  TextInput as RNTextInput,
  Text,
  View,
  type TextInputProps as RNTextInputProps,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { InputErrorMessage } from '../input-error-message';
import { getTextInputPreset } from './text-input-presets';
import type {
  Formatter,
  Sanitizer,
  TextInputHandle,
  TextInputStatus,
  TextInputTone,
  TextInputVariant,
  Validator,
} from './text-input-types';
import {
  resolveLegacyType,
  type LegacyTextInputType,
} from './text-input-utils';
import { useTextField } from './use-text-field';

export type TextInputAddonPosition = 'inside' | 'outside';

export interface TextInputProps extends Omit<
  RNTextInputProps,
  | 'children'
  | 'defaultValue'
  | 'editable'
  | 'maxLength'
  | 'onChangeText'
  | 'readOnly'
  | 'selection'
  | 'style'
  | 'type'
  | 'value'
> {
  value?: string;
  defaultValue?: string;
  onChangeText?: (value: string) => void;
  /**
   * What the field collects. Sets the keyboard, what characters it accepts,
   * how it is shaped on blur and when it is allowed to complain — never how it
   * looks. Every one of those is overridable prop by prop.
   */
  variant?: TextInputVariant;
  /** @deprecated Superseded by `variant`. Kept so older call sites still work. */
  type?: LegacyTextInputType;
  /** Forces the field's colour. Normally derived from the error/success state. */
  tone?: TextInputTone;
  /** State only the screen can know about — a lookup in flight, a check passed. */
  status?: TextInputStatus;
  label?: ReactNode;
  helperText?: ReactNode;
  /**
   * A message from outside the field — a server rejection, a cross-field rule.
   * Always outranks the field's own verdict.
   */
  error?: ReactNode;
  required?: boolean;
  showRequiredIndicator?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  prefix?: ReactNode;
  suffix?: ReactNode;
  prefixPosition?: TextInputAddonPosition;
  suffixPosition?: TextInputAddonPosition;
  /** Extra rules, merged over the variant's by `id`. */
  validators?: readonly Validator[];
  /** Overrides the variant's copy for an empty required field. */
  requiredMessage?: string;
  /**
   * Who decides what this field says.
   *
   * `auto` lets the variant's rules speak for themselves. `external` keeps the
   * sanitizing, the caret repair and the blur-time shaping but silences the
   * field's verdict, for a screen whose hook already owns the copy — two
   * sources phrasing the same complaint differently is worse than one.
   */
  validation?: 'auto' | 'external';
  /** Replaces the variant's per-keystroke filter. `null` accepts everything. */
  sanitize?: Sanitizer | null;
  /** Replaces the variant's blur-time shaping. `null` leaves the value alone. */
  format?: Formatter | null;
  /**
   * `reserve` (default) holds one line under the field whether or not there is
   * anything to say, so an error appearing mid-type cannot change the field's
   * height — which, inside a keyboard-aware scroller, is what makes the screen
   * lurch under the caret. `collapse` is for fields that can never speak.
   */
  messageSpace?: 'reserve' | 'collapse';
  maxLength?: number;
  onValidityChange?: (error: string | undefined) => void;
  className?: string;
  labelClassName?: string;
  inputClassName?: string;
  fieldClassName?: string;
  helperClassName?: string;
  errorClassName?: string;
  addonClassName?: string;
  /** Increment to replay the visual validation cue for this field. */
  shakeSignal?: number;
}

/**
 * The field's own type scale. Sizes match the design tokens; the editable line
 * and its addons run at 150% leading so ascenders and descenders are never
 * clipped, and the field's height still comes from the box below.
 */
const textClass = {
  label:
    'font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary',
  input: 'text-mobile-heading-3 leading-[150%] text-text-primary',
  addon: 'text-mobile-heading-3 leading-[150%] text-text-secondary',
  helper:
    'font-mulish text-mobile-tertiary-text text-text-secondary leading-[150%]',
  error:
    'font-mulish-bold text-mobile-tertiary-text text-semantic-error leading-[150%]',
  success:
    'font-mulish-bold text-mobile-tertiary-text text-semantic-success leading-[150%]',
  warning:
    'font-mulish-bold text-mobile-tertiary-text text-semantic-warning leading-[150%]',
  required:
    'font-mulish-bold text-mobile-tertiary-text text-semantic-error leading-[150%]',
};

/** The box's resting border/background per state; focus wins over `default`. */
const fieldToneClass: Record<TextInputTone, string> = {
  default: 'border-border-input',
  success: 'border-semantic-success bg-semantic-succ-bg',
  error: 'border-semantic-error bg-semantic-error-bg',
  warning: 'border-semantic-warning bg-semantic-warn-bg',
};

/** The message below the box takes the field's tone. */
const messageToneClass: Record<TextInputTone, string> = {
  default: textClass.helper,
  success: textClass.success,
  error: textClass.error,
  warning: textClass.warning,
};

/** One family app-wide, so a field's digits and its prose share the same face. */
const VALUE_FONT_CLASS = 'font-mulish';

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

function InputAddon({
  children,
  className,
  fontClass,
  position,
}: {
  children: ReactNode;
  className?: string;
  fontClass: string;
  position: TextInputAddonPosition;
}) {
  if (!hasContent(children)) return null;

  return (
    <View
      className={cn(
        'shrink-0 items-center justify-center',
        position === 'outside' &&
          'min-h-control rounded-input border border-border-input bg-bg-input-field px-3 py-3',
        className,
      )}
      pointerEvents="box-none"
    >
      {renderText(children, cn(fontClass, textClass.addon))}
    </View>
  );
}

const TextInputBase = forwardRef<TextInputHandle, TextInputProps>(
  (
    {
      value,
      defaultValue = '',
      onChangeText,
      variant,
      type,
      tone,
      status = 'default',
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
      validators,
      requiredMessage,
      validation = 'auto',
      sanitize,
      format,
      messageSpace = 'reserve',
      maxLength,
      onValidityChange,
      className,
      labelClassName,
      inputClassName,
      fieldClassName,
      helperClassName,
      errorClassName,
      addonClassName,
      shakeSignal,
      accessibilityLabel,
      accessibilityHint,
      placeholder,
      onBlur,
      onFocus,
      onSubmitEditing,
      // Native props the caller may override the variant with.
      autoCapitalize,
      autoComplete,
      autoCorrect,
      inputMode,
      keyboardType,
      multiline,
      returnKeyType,
      secureTextEntry,
      spellCheck,
      submitBehavior,
      textContentType,
      ...inputProps
    },
    forwardedRef,
  ) => {
    const inputRef = useRef<RNTextInput>(null);
    const themeColors = useThemeColors();
    const resolvedVariant = variant ?? resolveLegacyType(type);
    const preset = getTextInputPreset(resolvedVariant);
    const isBlocked = disabled || readOnly;

    const field = useTextField({
      value,
      defaultValue,
      onChangeText,
      variant: resolvedVariant,
      required,
      sanitize,
      format,
      validators,
      requiredMessage,
      runValidation: validation === 'auto',
      maxLength,
      onFocus: onFocus as unknown as (() => void) | undefined,
      onBlur: onBlur as unknown as (() => void) | undefined,
      onValidityChange,
    });

    // The handle reads the field through a ref rather than closing over it, so
    // it is built once instead of on every keystroke — a parent holding this
    // ref should never be handed a new object just because a character landed.
    const fieldRef = useRef(field);
    fieldRef.current = field;

    useImperativeHandle(
      forwardedRef,
      () => ({
        focus: () => inputRef.current?.focus(),
        blur: () => inputRef.current?.blur(),
        clear: () => fieldRef.current.reset(''),
        isFocused: () => inputRef.current?.isFocused() ?? false,
        getValue: () => fieldRef.current.value,
        validate: () => fieldRef.current.validate(),
      }),
      [],
    );

    // Wobbles the box and its addons, not the label or the message below it.
    const shakeStyle = useShakeOnSignal(shakeSignal);

    const shownError = hasContent(error) ? error : field.error;
    const isInvalid = hasContent(shownError);
    const resolvedTone: TextInputTone =
      tone ??
      (isInvalid ? 'error' : status === 'success' ? 'success' : 'default');

    const message = isInvalid ? (
      resolvedTone === 'error' ? (
        <InputErrorMessage className={errorClassName}>
          {shownError}
        </InputErrorMessage>
      ) : (
        renderText(shownError, messageToneClass[resolvedTone], helperClassName)
      )
    ) : (
      renderText(
        field.notice ?? helperText,
        messageToneClass[resolvedTone],
        helperClassName,
      )
    );

    const readableLabel = isTextLike(label) ? String(label) : undefined;
    const readableHelper = isTextLike(helperText)
      ? String(helperText)
      : undefined;

    // `inputMode` overrides `keyboardType` in React Native, so a field that set
    // both would silently ignore one of them. Whichever the caller named wins,
    // and the variant fills in only the other.
    const resolvedInputMode = inputMode ?? preset.keyboard.inputMode;
    const resolvedKeyboardType = resolvedInputMode
      ? undefined
      : (keyboardType ?? preset.keyboard.keyboardType);

    const resolvedMultiline = multiline ?? preset.keyboard.multiline;
    const chainsToNextField = Boolean(onSubmitEditing) && !resolvedMultiline;
    const resolvedReturnKeyType =
      returnKeyType ?? (chainsToNextField ? 'next' : 'done');
    const resolvedSubmitBehavior =
      submitBehavior ??
      (chainsToNextField
        ? 'submit'
        : resolvedMultiline
          ? 'blurAndSubmit'
          : undefined);

    const showSpinner = status === 'loading';
    const insideSuffix =
      suffix ?? (showSpinner ? <LoadingSpinner size={18} /> : null);
    const insideSuffixPosition = suffix ? suffixPosition : 'inside';

    return (
      <View className={cn('w-full gap-1', className)}>
        {hasContent(label) || (required && showRequiredIndicator) ? (
          <View className="flex-row items-center gap-1">
            {renderText(label, textClass.label, labelClassName)}
            {required && showRequiredIndicator ? (
              <Text className={textClass.required}>*</Text>
            ) : null}
          </View>
        ) : null}

        <Animated.View
          className="flex-row items-center gap-2"
          style={shakeStyle}
        >
          {prefix && prefixPosition === 'outside' ? (
            <InputAddon
              className={addonClassName}
              fontClass={VALUE_FONT_CLASS}
              position="outside"
            >
              {prefix}
            </InputAddon>
          ) : null}

          <View
            className={cn(
              'min-h-control min-w-0 flex-1 flex-row items-center gap-2  rounded-xl  border bg-bg-input-field px-3 py-4',
              fieldToneClass[resolvedTone],
              field.isFocused &&
                resolvedTone === 'default' &&
                'border-border-focus',
              disabled && 'opacity-50',
              fieldClassName,
            )}
          >
            {prefix && prefixPosition === 'inside' ? (
              <InputAddon
                className={addonClassName}
                fontClass={VALUE_FONT_CLASS}
                position="inside"
              >
                {prefix}
              </InputAddon>
            ) : null}

            <RNTextInput
              ref={inputRef}
              accessibilityHint={accessibilityHint ?? readableHelper}
              accessibilityLabel={accessibilityLabel ?? readableLabel}
              accessibilityState={{ disabled }}
              autoCapitalize={autoCapitalize ?? preset.keyboard.autoCapitalize}
              autoComplete={autoComplete ?? preset.keyboard.autoComplete}
              autoCorrect={autoCorrect ?? preset.keyboard.autoCorrect}
              className={cn(
                'min-w-0 flex-1  rounded-xl  p-0 outline-none',
                VALUE_FONT_CLASS,
                textClass.input,
                inputClassName,
              )}
              editable={!isBlocked}
              inputMode={resolvedInputMode}
              keyboardType={resolvedKeyboardType}
              maxLength={field.nativeMaxLength}
              multiline={resolvedMultiline}
              onBlur={field.onBlur}
              onChangeText={field.onChangeText}
              onFocus={field.onFocus}
              onSelectionChange={field.onSelectionChange}
              onSubmitEditing={onSubmitEditing}
              placeholder={placeholder}
              placeholderTextColor={themeColors.text.placeholder}
              returnKeyType={resolvedReturnKeyType}
              secureTextEntry={
                secureTextEntry ?? preset.keyboard.secureTextEntry
              }
              selection={field.selection}
              spellCheck={spellCheck ?? preset.keyboard.spellCheck}
              submitBehavior={resolvedSubmitBehavior}
              textContentType={
                textContentType ?? preset.keyboard.textContentType
              }
              value={field.value}
              {...inputProps}
            />

            {insideSuffix && insideSuffixPosition === 'inside' ? (
              <InputAddon
                className={addonClassName}
                fontClass={VALUE_FONT_CLASS}
                position="inside"
              >
                {insideSuffix}
              </InputAddon>
            ) : null}
          </View>

          {suffix && suffixPosition === 'outside' ? (
            <InputAddon
              className={addonClassName}
              fontClass={VALUE_FONT_CLASS}
              position="outside"
            >
              {suffix}
            </InputAddon>
          ) : null}
        </Animated.View>

        {messageSpace === 'collapse' ? (
          message
        ) : (
          // The reserved line is what makes `reserve` mean anything: an error
          // arriving mid-type must not change the field's height, or every
          // field below it shifts under the caret while the keyboard is up.
          // 1.125rem is the tallest of the two things that can land here — the
          // error row, whose 12px text runs at 150%.
          <View className="min-h-[1.125rem] justify-center">{message}</View>
        )}
      </View>
    );
  },
);

TextInputBase.displayName = 'TextInput';

export const TextInput = memo(TextInputBase);

/** The design-system name. `TextInput` stays for the call sites that use it. */
export const Input = TextInput;
