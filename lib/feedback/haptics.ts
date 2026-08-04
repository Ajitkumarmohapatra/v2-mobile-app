import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** The semantic tactile vocabulary used by BlinkMoney Wealth. */
export type HapticFeedback =
  'selection' | 'confirm' | 'success' | 'warning' | 'error';

const fire = (ios: () => Promise<void>, android: Haptics.AndroidHaptics) => {
  if (Platform.OS === 'web') return;
  try {
    const feedback =
      Platform.OS === 'android'
        ? Haptics.performAndroidHapticsAsync(android)
        : ios();

    // Tactile feedback is an enhancement. Unsupported or disabled feedback
    // must never alter validation, navigation, or transaction processing.
    void feedback.catch(() => undefined);
  } catch {
    // Some unsupported native implementations can fail synchronously.
  }
};

export const haptics: Record<HapticFeedback, () => void> = {
  selection: () =>
    fire(() => Haptics.selectionAsync(), Haptics.AndroidHaptics.Segment_Tick),
  confirm: () =>
    fire(
      () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
      Haptics.AndroidHaptics.Confirm,
    ),
  success: () =>
    fire(
      () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
      Haptics.AndroidHaptics.Confirm,
    ),
  warning: () =>
    fire(
      () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
      Haptics.AndroidHaptics.Reject,
    ),
  error: () =>
    fire(
      () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
      Haptics.AndroidHaptics.Reject,
    ),
};
