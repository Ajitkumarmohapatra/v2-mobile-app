import type { TextInputProps as RNTextInputProps } from 'react-native';

/**
 * When a rule is allowed to speak.
 *
 * `change` runs on every keystroke and is reserved for things that are
 * *structurally impossible* — a value no further typing can rescue. `blur` and
 * `submit` run completion rules, which is where "too short" and "required"
 * belong. Nothing that can still become valid is ever reported on `change`.
 */
export type FieldPhase = 'change' | 'blur' | 'submit';

/**
 * How far the value has got.
 *
 * `incomplete` is the state the old field had no name for: non-empty, not yet
 * valid, and still on a path to becoming valid. It never renders an error.
 */
export type FieldStatus = 'empty' | 'incomplete' | 'valid' | 'invalid';

/**
 * How the field reads. Drives border, background and the tone of the message
 * below it — never what the field accepts.
 */
export type TextInputTone = 'default' | 'success' | 'error' | 'warning';

/** Externally-driven state the field cannot work out for itself. */
export type TextInputStatus = 'default' | 'loading' | 'success';

export interface ValidatorContext {
  /** The field is marked required by the screen. */
  required: boolean;
  /** Which pass is running. */
  phase: FieldPhase;
  /** The user has typed into this field at least once since mount. */
  dirty: boolean;
}

/**
 * One rule. Returns the message to show, or `undefined` when it is satisfied.
 *
 * Validators are pure and independent of rendering, so a screen can run the
 * same array itself at submit time without mounting anything.
 */
export interface Validator {
  /** Stable name, for de-duplicating a preset's rule against a screen's. */
  id?: string;
  /** Phases this rule runs in. Defaults to `['blur', 'submit']`. */
  when?: readonly FieldPhase[];
  run: (value: string, context: ValidatorContext) => string | undefined;
}

/**
 * Per-keystroke filter. Must be **caret-safe**: it may drop characters, change
 * their case or cut a tail, but must never reorder or insert. Anything that
 * moves existing characters around belongs in a `Formatter`.
 */
export type Sanitizer = (raw: string) => string;

/** Blur/submit shaping — collapse, trim, title-case. Free to move characters. */
export type Formatter = (value: string) => string;

/** Native props a preset is allowed to decide. */
export interface TextInputKeyboardConfig {
  keyboardType?: RNTextInputProps['keyboardType'];
  /**
   * Set only when a preset genuinely needs it. `inputMode` overrides
   * `keyboardType` in React Native, so a preset must never supply both.
   */
  inputMode?: RNTextInputProps['inputMode'];
  autoCapitalize?: RNTextInputProps['autoCapitalize'];
  autoComplete?: RNTextInputProps['autoComplete'];
  textContentType?: RNTextInputProps['textContentType'];
  autoCorrect?: boolean;
  spellCheck?: boolean;
  secureTextEntry?: boolean;
  multiline?: boolean;
  /**
   * Native cap. Only set when the preset has **no** sanitizer: applied to raw
   * text, a native cap truncates a formatted paste (`+91 98765 43210`) before
   * the sanitizer ever sees it, and silently keeps the wrong characters.
   * Presets with a sanitizer clamp inside it instead.
   */
  maxLength?: number;
}

export interface TextInputPreset {
  /** Runs on every keystroke. Caret-safe by contract. */
  sanitize?: Sanitizer;
  /** Runs on blur and before submit. */
  format?: Formatter;
  /** Completion rules, in the order they should be reported. */
  validators?: readonly Validator[];
  /**
   * Answers `empty | incomplete | valid` for a sanitized value. `invalid` is
   * decided by the validators, not here.
   */
  completeness?: (value: string) => Exclude<FieldStatus, 'invalid'>;
  /**
   * What an empty required field is told. Distinct from the variant's own
   * complaint on purpose: "enter your mobile number" and "enter your 10-digit
   * mobile number" answer different mistakes, and using the second for the
   * first tells someone who has typed nothing that they typed it wrong.
   */
  requiredMessage?: string;
  /**
   * Shown when the raw input contained a character this field does not accept,
   * so a rejected paste is explained at the moment it happens rather than
   * vanishing silently.
   */
  charsetMessage?: string;
  /**
   * True when the raw input holds a character outside the allow-list.
   *
   * Deliberately separate from "the sanitizer changed something": uppercasing a
   * typed letter and swallowing a doubled space both change the value without
   * anybody having done anything wrong, and neither deserves a message.
   */
  charsetTest?: (raw: string) => boolean;
  keyboard: TextInputKeyboardConfig;
}

/** Field kinds this app actually collects. Audited against every screen. */
export type TextInputVariant =
  | 'text'
  | 'fullName'
  | 'kycName'
  | 'holderName'
  | 'email'
  | 'mobile'
  | 'pan'
  | 'ifsc'
  | 'accountNumber'
  | 'pincode'
  | 'aadhaarLastFour'
  | 'address'
  | 'numeric'
  | 'code';

/** Imperative handle a form gets from `ref`. */
export interface TextInputHandle {
  focus: () => void;
  blur: () => void;
  clear: () => void;
  isFocused: () => boolean;
  /** Current sanitized value, without waiting for a render. */
  getValue: () => string;
  /**
   * Runs the submit pass, shows any message, and returns it. A form walks its
   * refs with this to validate every field in one go.
   */
  validate: () => string | undefined;
}
