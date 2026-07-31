import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * The five feedback types the product spec defines, and the only vocabulary the
 * rest of the app uses. Screens and components never reach for `expo-haptics`
 * directly, so the platform mapping stays in one place.
 */
export type HapticType =
  'selection' | 'impact' | 'success' | 'warning' | 'error';

/**
 * Haptics are decoration: a device without a motor, a browser, or a user who
 * has switched system feedback off must never surface an error for one. Every
 * call is fire-and-forget and swallows its own rejection.
 */
const fire = (run: () => Promise<void>) => {
  if (Platform.OS === 'web') return;
  void run().catch(() => undefined);
};

/**
 * `selection` — picking an option, chip, tab or toggle.
 * `impact` — a primary confirm CTA press.
 * `success` — a task completed, verified or done.
 * `warning` — a destructive or exit confirmation.
 * `error` — a failure, mismatch or wrong input. Always paired with a shake.
 */
export const haptics: Record<HapticType, () => void> = {
  selection: () => fire(() => Haptics.selectionAsync()),
  impact: () =>
    fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  success: () =>
    fire(() =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
    ),
  warning: () =>
    fire(() =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
    ),
  error: () =>
    fire(() =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
    ),
};

/** Every call a no-op. Returned by `useHaptics` on out-of-scope routes. */
export const silentHaptics: Record<HapticType, () => void> = {
  selection: () => undefined,
  impact: () => undefined,
  success: () => undefined,
  warning: () => undefined,
  error: () => undefined,
};
