import { useCallback, useMemo, useReducer, useRef, useState } from 'react';
import type {
  NativeSyntheticEvent,
  TextInputSelectionChangeEventData,
} from 'react-native';
import { getTextInputPreset } from './text-input-presets';
import { clamp, pipe } from './text-input-sanitizers';
import type {
  FieldPhase,
  FieldStatus,
  Formatter,
  Sanitizer,
  TextInputVariant,
  Validator,
  ValidatorContext,
} from './text-input-types';
import {
  mergeValidators,
  requiredValidator,
  runValidators,
} from './text-input-validators';

export interface UseTextFieldOptions {
  /** Controlled value. Omit for an uncontrolled field. */
  value?: string;
  defaultValue?: string;
  onChangeText?: (value: string) => void;
  variant?: TextInputVariant;
  required?: boolean;
  /** Replaces the preset's per-keystroke filter. `null` disables it. */
  sanitize?: Sanitizer | null;
  /** Replaces the preset's blur-time shaping. `null` disables it. */
  format?: Formatter | null;
  /** Extra rules, merged over the preset's by `id`. */
  validators?: readonly Validator[];
  /** Overrides the variant's copy for an empty required field. */
  requiredMessage?: string;
  /**
   * `false` silences the field's own verdict entirely — sanitizing, caret
   * repair and formatting still run, but every message comes from the screen.
   * For a form whose hook already owns its copy, that is the difference between
   * one voice and two saying slightly different things about the same value.
   */
  runValidation?: boolean;
  /** Folded into the sanitizer rather than handed to the native input. */
  maxLength?: number;
  onFocus?: () => void;
  onBlur?: () => void;
  /** Fires whenever the field's own verdict changes. */
  onValidityChange?: (error: string | undefined, status: FieldStatus) => void;
}

export interface TextFieldState {
  value: string;
  status: FieldStatus;
  isFocused: boolean;
  /** The field's own message. External errors are the caller's business. */
  error: string | undefined;
  /** Neutral note — currently only "that character was not accepted". */
  notice: string | undefined;
  /** Set for exactly one render, when a rejected edit would move the caret. */
  selection: { start: number; end: number } | undefined;
  /** Native cap, only when no sanitizer is clamping already. */
  nativeMaxLength: number | undefined;
  onChangeText: (raw: string) => void;
  onFocus: () => void;
  onBlur: () => void;
  onSelectionChange: (
    event: NativeSyntheticEvent<TextInputSelectionChangeEventData>,
  ) => void;
  /** Runs the submit pass and shows whatever it finds. */
  validate: () => string | undefined;
  reset: (nextValue?: string) => void;
}

const identity: Sanitizer = (raw) => raw;

/**
 * Length of the edited run at the front of `next`, i.e. where the caret sits
 * after a single contiguous edit. Derived from the two strings rather than from
 * a selection event, because the order of `onChangeText` and
 * `onSelectionChange` is not the same on both platforms.
 */
function caretAfterEdit(previous: string, next: string): number {
  let prefix = 0;
  const limit = Math.min(previous.length, next.length);
  while (prefix < limit && previous[prefix] === next[prefix]) prefix += 1;

  let suffix = 0;
  while (
    suffix < limit - prefix &&
    previous[previous.length - 1 - suffix] === next[next.length - 1 - suffix]
  ) {
    suffix += 1;
  }

  return next.length - suffix;
}

/**
 * The field's brain: value, verdict and caret, with no opinion about how any of
 * it looks.
 *
 * Three rules hold the whole thing together.
 *
 * **Typing is never blocked by anything but a filter.** The per-keystroke pass
 * is a sanitizer and nothing else — no formatting, no network, no completion
 * checks. Sanitizers may only drop characters or change their case, so every
 * surviving character keeps its position and the caret keeps its meaning.
 *
 * **A value that could still become valid is never called invalid.** Completion
 * rules wait for blur or submit. Only a structurally impossible value — one no
 * further typing can rescue — speaks up mid-type.
 *
 * **A visible error clears itself.** Once a message is on screen, every
 * keystroke re-checks it, so a corrected field goes quiet without the user
 * having to blur it. It never *upgrades* to a different message mid-type.
 */
export function useTextField(options: UseTextFieldOptions): TextFieldState {
  const {
    value,
    defaultValue = '',
    onChangeText,
    variant = 'text',
    required = false,
    sanitize,
    format,
    validators,
    requiredMessage,
    runValidation = true,
    maxLength,
    onFocus,
    onBlur,
    onValidityChange,
  } = options;

  const preset = getTextInputPreset(variant);
  const isControlled = value !== undefined;

  // Latest-props refs so every handler below can stay referentially stable: a
  // field that hands its parent a new `onChangeText` each render would defeat
  // the memo that keeps one keystroke from re-rendering a whole form.
  const latest = useRef({
    onChangeText,
    onFocus,
    onBlur,
    onValidityChange,
    required,
  });
  latest.current = {
    onChangeText,
    onFocus,
    onBlur,
    onValidityChange,
    required,
  };

  const effectiveSanitize = useMemo<Sanitizer>(() => {
    const base =
      sanitize === null ? identity : (sanitize ?? preset.sanitize ?? identity);
    // A native `maxLength` is applied to raw text, so it truncates a formatted
    // paste before the sanitizer ever sees it — `+91 98765 43210` becomes
    // `+91 987654`, and the digits kept are the wrong ones. Clamping after
    // sanitizing is the only order that survives a paste.
    return maxLength ? pipe(base, clamp(maxLength)) : base;
  }, [maxLength, preset.sanitize, sanitize]);

  const effectiveFormat = useMemo<Formatter | undefined>(() => {
    if (format === null) return undefined;
    return format ?? preset.format;
  }, [format, preset.format]);

  const effectiveValidators = useMemo(() => {
    if (!runValidation) return undefined;
    // `required` is a rule, not just an asterisk. It goes in front of the
    // variant's own rules so an empty field is answered with "we need this"
    // rather than with the variant's complaint about a value that isn't there
    // — an empty mobile is not a badly-typed mobile.
    const base = required
      ? [
          requiredValidator(requiredMessage ?? preset.requiredMessage),
          ...(preset.validators ?? []),
        ]
      : preset.validators;
    return mergeValidators(base, validators);
  }, [
    preset.requiredMessage,
    preset.validators,
    required,
    requiredMessage,
    runValidation,
    validators,
  ]);

  const [internalValue, setInternalValue] = useState(() =>
    effectiveSanitize(value ?? defaultValue),
  );
  const [isFocused, setIsFocused] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [notice, setNotice] = useState<string | undefined>();
  const [selection, setSelection] = useState<
    { start: number; end: number } | undefined
  >();
  const [, forceRender] = useReducer((count: number) => count + 1, 0);

  const currentValue = isControlled ? (value ?? '') : internalValue;

  const dirty = useRef(false);
  const errorVisible = useRef(false);
  // Handlers read the value through a ref so they never need it as a dependency.
  const valueRef = useRef(currentValue);
  valueRef.current = currentValue;
  const noticeRef = useRef(notice);
  noticeRef.current = notice;

  const rules = useRef({
    sanitize: effectiveSanitize,
    format: effectiveFormat,
    validators: effectiveValidators,
  });
  rules.current = {
    sanitize: effectiveSanitize,
    format: effectiveFormat,
    validators: effectiveValidators,
  };

  const status = useMemo<FieldStatus>(() => {
    if (error) return 'invalid';
    const complete = preset.completeness?.(currentValue);
    if (complete) return complete;
    return currentValue ? 'valid' : 'empty';
  }, [currentValue, error, preset]);

  const context = useCallback(
    (phase: FieldPhase): ValidatorContext => ({
      phase,
      required: latest.current.required,
      dirty: dirty.current,
    }),
    [],
  );

  const publish = useCallback((next: string | undefined) => {
    setError((current) => (current === next ? current : next));
    errorVisible.current = Boolean(next);
    latest.current.onValidityChange?.(next, next ? 'invalid' : 'valid');
  }, []);

  /** Writes a value out, to internal state or to the parent, never to both. */
  const commit = useCallback(
    (next: string) => {
      if (!isControlled) setInternalValue(next);
      valueRef.current = next;
      latest.current.onChangeText?.(next);
    },
    [isControlled],
  );

  const handleChangeText = useCallback(
    (raw: string) => {
      const previous = valueRef.current;
      const sanitized = rules.current.sanitize(raw);
      // Three different things, kept apart on purpose. `corrected` means the
      // native input is now holding text we do not want. `shortened` means
      // characters actually went missing, which is the only case where the
      // caret needs putting back — uppercasing a letter leaves every index
      // exactly where it was. `refused` means the user typed something this
      // field does not take, which is the only case worth a message.
      const corrected = sanitized !== raw;
      const shortened = sanitized.length < raw.length;
      const refused = corrected && Boolean(preset.charsetTest?.(raw));

      if (shortened) {
        // The text React is about to hand the native input is shorter than what
        // the keystroke produced, so the platform would otherwise park the
        // caret at the end of the field.
        const caretInRaw = caretAfterEdit(previous, raw);
        const caret = rules.current.sanitize(raw.slice(0, caretInRaw)).length;
        setSelection(
          caret === sanitized.length ? undefined : { start: caret, end: caret },
        );
      }

      if (refused) setNotice(preset.charsetMessage);
      else if (noticeRef.current) setNotice(undefined);

      dirty.current = true;

      if (sanitized === previous) {
        // Nothing changed for the parent, but the native input is holding the
        // refused character. A render is what pushes the corrected text back
        // down to it — `setNativeProps` is not an option under Fabric.
        if (corrected) forceRender();
        return;
      }

      commit(sanitized);

      // Structural rules speak on every keystroke; everything else waits.
      const structural = runValidators(
        rules.current.validators,
        sanitized,
        context('change'),
      );
      if (structural) {
        publish(structural);
        return;
      }
      // Already showing something: the user is now editing, so the message has
      // to be able to go away without them having to leave the field.
      //
      // It clears on either of two grounds. The obvious one is that the value is
      // now good. The one that matters more is that the value has gone back to
      // being *unfinished* — an error that says "enter all ten digits" must not
      // stay on screen while the sixth, seventh and eighth are being typed. That
      // is the same complaint restated on every keystroke, which is exactly what
      // makes a field feel like it is nagging.
      //
      // What it never does is swap in a *different* message mid-type.
      //
      // Nothing structural was wrong — that case returned above — so the only
      // question left is whether the value has arrived or is still on its way.
      if (errorVisible.current) {
        const unfinished = preset.completeness?.(sanitized) !== 'valid';
        const stillWrong = runValidators(
          rules.current.validators,
          sanitized,
          context('blur'),
        );
        if (unfinished || !stillWrong) publish(undefined);
      }
    },
    [commit, context, preset, publish],
  );

  const handleFocus = useCallback(() => {
    setIsFocused(true);
    latest.current.onFocus?.();
  }, []);

  const handleBlur = useCallback(() => {
    setIsFocused(false);
    setNotice(undefined);

    const formatted = rules.current.format
      ? rules.current.format(valueRef.current)
      : valueRef.current;
    if (formatted !== valueRef.current) commit(formatted);

    publish(
      runValidators(rules.current.validators, formatted, context('blur')),
    );
    latest.current.onBlur?.();
  }, [commit, context, publish]);

  const handleSelectionChange = useCallback(
    (_event: NativeSyntheticEvent<TextInputSelectionChangeEventData>) => {
      // The override is worth exactly one render. Holding it any longer would
      // fight every later caret move the user makes by hand.
      setSelection((current) => (current ? undefined : current));
    },
    [],
  );

  const validate = useCallback(() => {
    const formatted = rules.current.format
      ? rules.current.format(valueRef.current)
      : valueRef.current;
    if (formatted !== valueRef.current) commit(formatted);
    const message = runValidators(
      rules.current.validators,
      formatted,
      context('submit'),
    );
    publish(message);
    return message;
  }, [commit, context, publish]);

  const reset = useCallback(
    (nextValue = '') => {
      dirty.current = false;
      errorVisible.current = false;
      setError(undefined);
      setNotice(undefined);
      setSelection(undefined);
      const sanitized = rules.current.sanitize(nextValue);
      if (!isControlled) setInternalValue(sanitized);
      valueRef.current = sanitized;
    },
    [isControlled],
  );

  return {
    value: currentValue,
    status,
    isFocused,
    error,
    notice,
    selection,
    // Only safe to hand to the native input when nothing is clamping already;
    // otherwise the cap would run against raw text and cut the wrong end.
    nativeMaxLength:
      rules.current.sanitize === identity
        ? (maxLength ?? preset.keyboard.maxLength)
        : undefined,
    onChangeText: handleChangeText,
    onFocus: handleFocus,
    onBlur: handleBlur,
    onSelectionChange: handleSelectionChange,
    validate,
    reset,
  };
}
