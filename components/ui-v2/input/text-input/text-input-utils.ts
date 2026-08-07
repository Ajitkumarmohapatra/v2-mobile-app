import { getTextInputPreset } from './text-input-presets';
import type { TextInputVariant } from './text-input-types';

/**
 * The field kinds the component used to expose through `type`.
 *
 * Kept so call sites outside the component tree — `useMobileInput` sanitises a
 * phone number without rendering anything — keep working while `variant` takes
 * over as the name for what a field collects.
 */
export type LegacyTextInputType =
  'text' | 'numeric' | 'phone' | 'pan' | 'email';

const LEGACY_VARIANTS: Record<LegacyTextInputType, TextInputVariant> = {
  text: 'text',
  numeric: 'numeric',
  phone: 'mobile',
  pan: 'pan',
  email: 'email',
};

export function resolveLegacyType(
  type: LegacyTextInputType | undefined,
): TextInputVariant {
  return type ? LEGACY_VARIANTS[type] : 'text';
}

/**
 * Applies a variant's per-keystroke filter outside of React. Useful where a
 * hook has to reason about the same value the field would have produced.
 */
export function sanitizeTextInputValue(
  type: LegacyTextInputType | TextInputVariant,
  value: string,
): string {
  const variant =
    type in LEGACY_VARIANTS
      ? LEGACY_VARIANTS[type as LegacyTextInputType]
      : (type as TextInputVariant);
  const preset = getTextInputPreset(variant);
  return preset.sanitize ? preset.sanitize(value) : value;
}
