import { useThemeColors } from '@/lib/theme';
import { Stack } from 'expo-router';

/**
 * Profile owns its own stack so its screens have a parent that is real.
 *
 * `anchor` is what does the work: a link, a notification or a `replace` that
 * lands on About or Terms mounts Profile underneath it, so Back has somewhere
 * to go without the screen having to name it. Flat in the root stack, those
 * same entries left a single route with nothing behind it.
 */
export const unstable_settings = {
  anchor: 'index',
};

export default function ProfileLayout() {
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
