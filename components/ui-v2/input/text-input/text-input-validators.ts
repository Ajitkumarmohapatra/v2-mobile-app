import {
  isPartialPan,
  isValidIndianMobile,
  validateEmailAddress,
  validatePan,
} from '@/lib/utils';
import type {
  FieldPhase,
  Validator,
  ValidatorContext,
} from './text-input-types';

/**
 * Composable field rules.
 *
 * Two things keep this list honest:
 *
 * 1. Nothing here knows anything about *this* user — whether a PAN is already
 *    registered, whether an IFSC is supported, whether an email is taken. Those
 *    are the screen's business and arrive through the `error` prop.
 * 2. A rule that runs on `change` must only fire for a value no further typing
 *    can rescue. "Two characters of a PAN" is incomplete, not invalid; "a digit
 *    where the PAN's first letter goes" is invalid, and says so immediately.
 */

const BLUR_AND_SUBMIT: readonly FieldPhase[] = ['blur', 'submit'];
const EVERY_PHASE: readonly FieldPhase[] = ['change', 'blur', 'submit'];

export function runsIn(validator: Validator, phase: FieldPhase): boolean {
  return (validator.when ?? BLUR_AND_SUBMIT).includes(phase);
}

/**
 * First message from the rules that run in this phase, or `undefined`.
 *
 * Order is the preset's order, so the most specific complaint wins over the
 * most general one without any sorting at the call site.
 */
export function runValidators(
  validators: readonly Validator[] | undefined,
  value: string,
  context: ValidatorContext,
): string | undefined {
  if (!validators?.length) return undefined;
  for (const validator of validators) {
    if (!runsIn(validator, context.phase)) continue;
    const message = validator.run(value, context);
    if (message) return message;
  }
  return undefined;
}

/**
 * Emptiness.
 *
 * Deliberately silent on the blur of a field the user never typed into —
 * tabbing past an untouched field is not a mistake worth shouting about, and
 * submit will catch it anyway. Once the field has been typed into, blurring it
 * empty *is* a correction worth flagging.
 */
export function requiredValidator(
  message = 'This field is required',
): Validator {
  return {
    id: 'required',
    when: BLUR_AND_SUBMIT,
    run: (value, context) => {
      if (!context.required) return undefined;
      if (value.trim().length > 0) return undefined;
      if (context.phase === 'submit' || context.dirty) return message;
      return undefined;
    },
  };
}

/** Length floor, checked once the user has committed to a value. */
export function minLengthValidator(min: number, message: string): Validator {
  return {
    id: 'minLength',
    when: BLUR_AND_SUBMIT,
    run: (value) => {
      const trimmed = value.trim();
      if (!trimmed) return undefined;
      return trimmed.length < min ? message : undefined;
    },
  };
}

export function maxLengthValidator(max: number, message: string): Validator {
  return {
    id: 'maxLength',
    when: EVERY_PHASE,
    run: (value) => (value.trim().length > max ? message : undefined),
  };
}

export function exactLengthValidator(
  length: number,
  message: string,
): Validator {
  return {
    id: 'exactLength',
    when: BLUR_AND_SUBMIT,
    run: (value) => {
      const trimmed = value.trim();
      if (!trimmed) return undefined;
      return trimmed.length === length ? undefined : message;
    },
  };
}

/** Completion rule: the finished value must match. Empty stays quiet. */
export function patternValidator(pattern: RegExp, message: string): Validator {
  return {
    id: 'pattern',
    when: BLUR_AND_SUBMIT,
    run: (value) => {
      const trimmed = value.trim();
      if (!trimmed) return undefined;
      return pattern.test(trimmed) ? undefined : message;
    },
  };
}

/**
 * Structural rule: fires *while typing* when the value can no longer become
 * valid. `isStillPossible` answers "could more typing fix this?".
 */
export function structuralValidator(
  isStillPossible: (value: string) => boolean,
  message: string,
): Validator {
  return {
    id: 'structural',
    when: EVERY_PHASE,
    run: (value) => {
      if (!value) return undefined;
      return isStillPossible(value) ? undefined : message;
    },
  };
}

export function emailValidator(message = 'Enter a valid email'): Validator {
  return {
    id: 'email',
    when: BLUR_AND_SUBMIT,
    run: (value) => {
      const trimmed = value.trim();
      if (!trimmed) return undefined;
      return validateEmailAddress(trimmed) ? undefined : message;
    },
  };
}

export function mobileValidator(): Validator {
  return {
    id: 'mobile',
    when: BLUR_AND_SUBMIT,
    run: (value) => {
      const digits = value.trim();
      if (!digits) return undefined;
      if (digits.length < 10) return 'Enter your 10-digit mobile number';
      return isValidIndianMobile(digits)
        ? undefined
        : 'Enter a valid 10-digit Indian mobile number';
    },
  };
}

/**
 * PAN, in two halves.
 *
 * The structural half runs on every keystroke and only complains about a
 * prefix that has already gone wrong positionally — a digit in one of the five
 * leading letter slots, say. The completion half waits for blur, so five
 * correct characters are never called invalid.
 */
export function panStructureValidator(): Validator {
  return structuralValidator(isPartialPan, 'Enter a valid PAN');
}

export function panCompletionValidator(): Validator {
  return {
    id: 'pan',
    when: BLUR_AND_SUBMIT,
    run: (value) => {
      const trimmed = value.trim();
      if (!trimmed) return undefined;
      if (trimmed.length < 10) return 'Enter all 10 characters of your PAN';
      return validatePan(trimmed) ? undefined : 'Enter a valid PAN';
    },
  };
}

/**
 * Confirmation fields. While the user is still typing, a shorter entry is not
 * yet a mismatch — only a prefix that has already diverged is. Blur and submit
 * drop that grace.
 */
export function matchesValidator(
  getTarget: () => string,
  message: string,
): Validator {
  return {
    id: 'matches',
    when: EVERY_PHASE,
    run: (value, context) => {
      const entered = value.trim();
      const target = getTarget().trim();
      if (!entered) return undefined;
      if (context.phase === 'change' && entered.length < target.length) {
        return target.startsWith(entered) ? undefined : message;
      }
      return entered === target ? undefined : message;
    },
  };
}

/** Escape hatch for a screen-specific rule that is still generic in shape. */
export function customValidator(
  run: (value: string, context: ValidatorContext) => string | undefined,
  when: readonly FieldPhase[] = BLUR_AND_SUBMIT,
): Validator {
  return { id: 'custom', when, run };
}

/**
 * Merges a preset's rules with a screen's, letting the screen replace any rule
 * it names. Same `id` means "mine instead of yours", so overriding the
 * required copy does not also lose the format check.
 */
export function mergeValidators(
  presetValidators: readonly Validator[] | undefined,
  ownValidators: readonly Validator[] | undefined,
): readonly Validator[] | undefined {
  if (!presetValidators?.length) return ownValidators;
  if (!ownValidators?.length) return presetValidators;
  const overridden = new Set(
    ownValidators.map((validator) => validator.id).filter(Boolean),
  );
  return [
    ...presetValidators.filter(
      (validator) => !validator.id || !overridden.has(validator.id),
    ),
    ...ownValidators,
  ];
}
