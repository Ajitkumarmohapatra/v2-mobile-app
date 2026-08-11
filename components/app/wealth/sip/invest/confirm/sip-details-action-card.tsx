import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { ChevronRight, FileText } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

export interface SipDetailsActionCardProps {
  onPress: () => void;
  label?: string;
}

/**
 * Way into the SIP's own status hub from the result screen — a real navigation,
 * so the row is a button rather than a decorative summary.
 */
export function SipDetailsActionCard({
  onPress,
  label = 'View SIP details',
}: SipDetailsActionCardProps) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      className="w-full flex-row items-center gap-3 rounded-small-card bg-bg-card p-4"
      onPress={onPress}
    >
      <View className="size-10 items-center justify-center rounded-[10px] bg-bg-icon-bg">
        <NativeWindLucideIcon
          className="text-brand-icons"
          icon={FileText}
          size={20}
        />
      </View>
      <Text className="min-w-0 flex-1 font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        {label}
      </Text>
      <NativeWindLucideIcon
        className="text-text-secondary"
        icon={ChevronRight}
        size={20}
      />
    </Pressable>
  );
}
