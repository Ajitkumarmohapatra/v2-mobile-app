import { haptics as feedbackHaptics } from '@/lib/feedback';

/**
 * Compatibility vocabulary for out-of-scope app surfaces that already used
 * the legacy hook. Native mappings still live only in `lib/feedback`.
 */
export type HapticType =
  'selection' | 'impact' | 'success' | 'warning' | 'error';

export const haptics: Record<HapticType, () => void> = {
  selection: feedbackHaptics.selection,
  impact: feedbackHaptics.confirm,
  success: feedbackHaptics.success,
  warning: feedbackHaptics.warning,
  error: feedbackHaptics.error,
};

export const silentHaptics: Record<HapticType, () => void> = {
  selection: () => undefined,
  impact: () => undefined,
  success: () => undefined,
  warning: () => undefined,
  error: () => undefined,
};
