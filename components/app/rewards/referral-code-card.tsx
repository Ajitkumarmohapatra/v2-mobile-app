import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Check, ChevronRight, Copy } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

export interface ReferralCodeCardProps {
  code: string;
  /** Shows the copied state on the trailing control. */
  copied: boolean;
  onCopy: () => void;
  /** Opens the "what counts as a successful referral" sheet. */
  onCriteriaPress: () => void;
}

/** The user's referral code, tappable anywhere to copy. */
export function ReferralCodeCard({
  code,
  copied,
  onCopy,
  onCriteriaPress,
}: ReferralCodeCardProps) {
  return (
    <Card
      bg="card"
      border
      className="rounded-xl border-[0.5px]"
      contentClassName="w-full gap-2 px-4 py-3"
      width="fill"
    >
      <Pressable
        accessibilityHint="Copies your referral code to the clipboard"
        accessibilityLabel={`Your referral code ${code}`}
        accessibilityRole="button"
        className="w-full flex-row items-center justify-between gap-3 active:opacity-90"
        onPress={onCopy}
      >
        <View className="min-w-0 flex-1 gap-1">
          <Text className="font-mulish-bold text-mobile-tertiary-text uppercase leading-[150%] text-text-tertiary">
            Your referral code
          </Text>
          <Text
            className="font-mulish-extrabold text-mobile-heading-2 leading-[130%] text-text-primary"
            numberOfLines={1}
          >
            {code}
          </Text>
        </View>
        <View className="flex-row items-center gap-2 rounded-pill bg-brand-tint-light px-3 py-2">
          <NativeWindLucideIcon
            className="text-text-link"
            icon={copied ? Check : Copy}
            size={16}
          />
          <Text className="font-mulish-bold text-mobile-secondary-text leading-[150%] text-text-link">
            {copied ? 'Copied' : 'Copy'}
          </Text>
        </View>
      </Pressable>

      <View className="h-px w-full bg-border-subtle" />

      <Pressable
        accessibilityRole="button"
        className="w-full flex-row items-center justify-between gap-3 active:opacity-90"
        onPress={onCriteriaPress}
      >
        <Text className="min-w-0 flex-1 font-mulish text-mobile-body-text leading-[150%] text-text-link">
          What counts as a successful referral?
        </Text>
        <NativeWindLucideIcon
          className="text-text-link"
          icon={ChevronRight}
          size={18}
        />
      </Pressable>
    </Card>
  );
}
