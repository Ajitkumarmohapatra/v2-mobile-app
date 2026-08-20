import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { Info } from 'lucide-react-native';
import { Text, View } from 'react-native';

export interface TransactionNoteBannerProps {
  /** Backend `actionTitle`. Omitted when core-server published none. */
  title?: string | null;
  /** Backend `actionBody` — what the user should know or do next. */
  body: string;
}

/**
 * The informational note under the hero — what happens next, or what to do
 * about a failure.
 *
 * Always the info treatment, including on a failed order: the verdict is
 * already stated in red above it, and repeating the alarm on the line that
 * explains the refund reads as a second, separate problem.
 */
export function TransactionNoteBanner({
  title,
  body,
}: TransactionNoteBannerProps) {
  return (
    <View className="w-full flex-row items-start gap-2 rounded-small-card border border-semantic-info/20 bg-semantic-info-bg p-3">
      <NativeWindLucideIcon
        className="text-semantic-info"
        icon={Info}
        size={16}
        strokeWidth={2}
      />
      <View className="min-w-0 flex-1 gap-0.5">
        {title ? (
          <Text className="font-mulish-bold text-mobile-secondary-text leading-[150%] text-text-primary">
            <Numerals>{title}</Numerals>
          </Text>
        ) : null}
        <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-primary">
          <Numerals>{body}</Numerals>
        </Text>
      </View>
    </View>
  );
}
