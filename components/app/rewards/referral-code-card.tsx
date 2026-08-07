import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Check, Copy } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

export interface ReferralCodeCardProps {
  code: string;
  /** Shows the copied state on the trailing control. */
  copied: boolean;
  onCopy: () => void;
}

/** The user's referral code, tappable anywhere to copy. */
export function ReferralCodeCard({
  code,
  copied,
  onCopy,
}: ReferralCodeCardProps) {
  return (
    <Pressable
      accessibilityHint="Copies your referral code to the clipboard"
      accessibilityLabel={`Your referral code ${code}`}
      accessibilityRole="button"
      className="w-full flex-row items-center justify-between gap-3 rounded-small-card border border-brand-accent bg-brand-secondary p-4 active:opacity-90"
      onPress={onCopy}
    >
      <View className="min-w-0 flex-1 gap-1">
        <Text className="font-mulish-bold text-mobile-tertiary-text uppercase leading-[150%] text-brand-accent">
          Your referral code
        </Text>
        <Text
          className="font-mulish-extrabold text-mobile-heading-2 leading-[130%] text-brand-accent"
          numberOfLines={1}
        >
          {code}
        </Text>
      </View>
      <View className="flex-row items-center gap-2 rounded-pill bg-brand-accent px-3 py-2">
        <NativeWindLucideIcon
          className="text-brand-secondary"
          icon={copied ? Check : Copy}
          size={16}
        />
        <Text className="font-mulish-bold text-mobile-secondary-text leading-[150%] text-brand-secondary">
          {copied ? 'Copied' : 'Copy'}
        </Text>
      </View>
    </Pressable>
  );
}
