import GoogleGLogo from '@/assets/images/google-g-logo.svg';
import { useColorScheme } from 'nativewind';
import { Text, View } from 'react-native';
import { Button, type ButtonStatus } from './button';

/**
 * Google-branded button, styled to Google's Sign In With Google specification:
 * neutral surface, 1px stroke, the unmodified four-colour G mark at 20px, a
 * 10px gap, and one of Google's approved labels.
 *
 * Brand colours are hard-coded rather than themed — they are Google's, not
 * ours — but light/dark still follow the app's colour scheme, which Google's
 * spec provides for. The typeface stays Mulish so the button sits in the
 * existing design system; that is the one documented deviation from the spec.
 *
 * Class strings are written out in full, not composed, so Tailwind's content
 * scan emits these arbitrary colour utilities.
 */

const GOOGLE_THEME = {
  light: {
    container: 'border-[#747775] bg-[#FFFFFF]',
    label: 'text-[#1F1F1F]',
  },
  dark: {
    container: 'border-[#8E918F] bg-[#131314]',
    label: 'text-[#E3E3E3]',
  },
} as const;

export interface GoogleButtonProps {
  /**
   * One of Google's approved strings. Defaults to "Continue with Google" —
   * the closest approved label for a flow that is not a primary sign-in.
   */
  label?: string;
  status?: ButtonStatus;
  onPress: () => void;
}

export function GoogleButton({
  label = 'Continue with Google',
  status = 'default',
  onPress,
}: GoogleButtonProps) {
  const { colorScheme } = useColorScheme();
  const theme = GOOGLE_THEME[colorScheme === 'dark' ? 'dark' : 'light'];

  return (
    <Button
      accessibilityLabel={label}
      className={`border px-3 ${theme.container}`}
      gap={0.625}
      height={3}
      heightStyle="fit"
      iconClassName={theme.label}
      status={status}
      variant="custom"
      widthStyle="fill"
      onPress={onPress}
    >
      <View className="flex-row items-center gap-[0.625rem]">
        <GoogleGLogo height={20} width={20} />
        <Text
          className={`font-mulish-bold text-mobile-button-text leading-[150%] ${theme.label}`}
        >
          {label}
        </Text>
      </View>
    </Button>
  );
}
