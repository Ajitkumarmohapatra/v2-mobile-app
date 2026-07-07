import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

import { InlineTextLink } from '@/components/ui/text/text-link';

export interface ResendOtpProps {
  /** Seconds until resend is available. `0` shows the active resend link. */
  secondsRemaining: number;
  onResend?: () => void;
  className?: string;
}

/**
 * BM Design OTP resend row — countdown or tappable “Resend OTP” link.
 * Countdown: `Resend OTP in 28s`. Active: `Didn’t get it? Resend OTP`.
 */
export function ResendOtp({
  secondsRemaining,
  onResend,
  className,
}: ResendOtpProps) {
  const canResend = secondsRemaining <= 0;

  return (
    <View className={cn('self-start', className)}>
      {canResend ? (
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
        >
          Didn&apos;t get it?{' '}
          <InlineTextLink onPress={onResend}>Resend OTP</InlineTextLink>
        </Text>
      ) : (
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
        >
          Resend OTP in {secondsRemaining}s
        </Text>
      )}
    </View>
  );
}
