import { useThemeColors } from '@/lib/theme';
import { Stack } from 'expo-router';

/**
 * Withdraw owns its own stack, anchored on its first screen.
 *
 * The flow is linear and user-driven — amount, confirm, consent — but its error
 * paths `replace` back to the amount screen, which in the flat root stack left
 * that screen with the withdraw landing page no longer behind it. Anchoring
 * mounts the landing page under every step, so Back is structural again rather
 * than a target each screen has to name.
 *
 * Deliberately not applied to SIP setup: those steps are chosen by the
 * readiness gate rather than by the user, and a step re-entered by Back is
 * re-resolved and sent forward again. Their Back is declared instead — see
 * `sipSetupStepBackHref`.
 */
export const unstable_settings = {
  anchor: 'index',
};

export default function WithdrawLayout() {
  const themeColors = useThemeColors();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: themeColors.bg.page },
      }}
    />
  );
}
